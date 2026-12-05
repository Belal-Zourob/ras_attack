import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import multer from "multer";
import { fileURLToPath } from "node:url";
import { openDatabase } from "./db.js";
import { loginUrl, registerUrl, logoutUrl, callback } from "./oidc.js";
import * as security from "./security.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const required = (name) => { if (!process.env[name]) throw new Error(`Missing ${name}`); return process.env[name]; };
const port = Number(process.env.PORT || 3000);
const config = { port, publicUrl: process.env.PUBLIC_URL || `http://localhost:${port}`, issuer: required("OIDC_ISSUER_URL").replace(/\/$/, ""), clientId: required("OIDC_CLIENT_ID"), clientSecret: required("OIDC_CLIENT_SECRET"), sessionSecret: required("SESSION_SECRET"), backupKey: Buffer.from(required("BACKUP_KEY"), "hex"), cookieSecure: process.env.COOKIE_SECURE === "true" };
if (config.backupKey.length !== 32) throw new Error("BACKUP_KEY must be 64 hex characters");
fs.mkdirSync("uploads", { recursive: true });
const db = openDatabase();
const MAX_ATTACHMENTS_PER_USER = 100;
const MAX_ATTACHMENT_BYTES_PER_USER = 100 * 1024 * 1024;
const MAX_NOTES_PER_USER = 500;
const MAX_NOTE_BYTES_PER_USER = 10 * 1024 * 1024;
const MAX_TAG_LENGTH = 64;
const MAX_PREF_NOTES_PER_USER = 64;
const MAX_PREF_BYTES_PER_NOTE = 8 * 1024;
const MAX_MULTIPART_REQUEST_BYTES = 6 * 1024 * 1024;
const MAX_ACTIVE_MULTIPART_BYTES = 32 * 1024 * 1024;
const MAX_ACTIVE_MULTIPART_BYTES_PER_USER = 12 * 1024 * 1024;
const MAX_ACTIVE_MULTIPARTS = 8;
const MAX_ACTIVE_MULTIPARTS_PER_USER = 2;
const MULTIPART_TIMEOUT_MS = 120000;
const upload = multer({ dest: "uploads/", limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10, parts: 12, fieldSize: 16 * 1024 } });
const app = express();
app.set("view engine", "ejs"); app.set("views", path.join(here, "..", "views"));
app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"], scriptSrcAttr: ["'unsafe-inline'"], styleSrc: ["'self'"], imgSrc: ["'self'", "data:"], formAction: ["'self'", config.issuer], upgradeInsecureRequests: null } } }));
app.use(express.urlencoded({ extended: false, limit: "100kb" })); app.use(express.json({ limit: "100kb" })); app.use(cookieParser(config.sessionSecret)); app.use("/static", express.static(path.join(here, "..", "public")));

const random = (n = 32) => crypto.randomBytes(n).toString("base64url");
const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const notePrefs = new Map();
function merge(target, source) {
  for (const key in source) {
    const v = source[key];
    if (v && typeof v === "object") { if (!target[key]) target[key] = {}; merge(target[key], v); }
    else target[key] = v;
  }
  return target;
}
function prefsPayloadAllowed(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  let encoded;
  try { encoded = JSON.stringify(value); } catch { return false; }
  if (Buffer.byteLength(encoded) > MAX_PREF_BYTES_PER_NOTE) return false;
  const stack = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length) {
    const item = stack.pop();
    if (item.depth > 20 || ++nodes > 500) return false;
    for (const child of Object.values(item.value)) {
      if (child && typeof child === "object") stack.push({ value: child, depth: item.depth + 1 });
    }
  }
  return true;
}
function updatePrefs(userId, noteId, source) {
  if (!prefsPayloadAllowed(source)) return null;
  const userPrefs = notePrefs.get(userId) || new Map();
  const current = userPrefs.get(noteId) || {};
  if (!userPrefs.has(noteId) && userPrefs.size >= MAX_PREF_NOTES_PER_USER) return null;
  const candidate = structuredClone(current);
  merge(candidate, source);
  let encoded;
  try { encoded = JSON.stringify(candidate); } catch { return null; }
  if (Buffer.byteLength(encoded) > MAX_PREF_BYTES_PER_NOTE) return null;
  userPrefs.set(noteId, candidate);
  notePrefs.set(userId, userPrefs);
  return candidate;
}
function clearNotePrefs(noteId) {
  for (const [userId, userPrefs] of notePrefs) {
    userPrefs.delete(noteId);
    if (!userPrefs.size) notePrefs.delete(userId);
  }
}
const sqlBlock = /(\bunion\b|\binsert\b|\bupdate\b|\bdelete\b|\bdrop\b|\bexec\b|\bsubstr\b|\bsubstring\b|\bunicode\b|\bhex\b|\bunhex\b|\bascii\b|\blike\b|\bglob\b|\binstr\b|\breplace\b|\bprintf\b|\bcast\b|\bchar\b|\bconcat\b|\b0x[0-9a-f]+\b|--|\/\*|;)/i;
const tags = (v) => [...new Set(String(v || "").split(",").map(x => x.trim()).filter(Boolean).filter(t => !sqlBlock.test(t)).map(t => t.slice(0, MAX_TAG_LENGTH)))].slice(0, 20);
const sortGuard = (s) => sqlBlock.test(String(s || "")) ? "" : String(s || "");
const xssBlock = /<script\b[^>]*>[\s\S]*?<\/script\s*>/gi;
const evtBlock = /\bon\w+\s*=/gi;
const jsBlock = /\b(alert|confirm|prompt|print|eval|document|window|fetch|XMLHttpRequest|Function|constructor|setTimeout|setInterval|location|cookie|innerHTML|outerHTML|write|top|parent|frames|globalThis|import|self|this|join|String|Number|Array|Object|Boolean|fromCharCode|charCodeAt|toString|apply|call|bind|prototype|Reflect|Proxy|atob|btoa|require|process|source|slice|substring|substr|charAt|split|replace|match|search|repeat|concat|reduce|map|filter|find|from|of|assign|create|define|has|get|set|name|raw|then|catch|finally)\b|ownerDoc|__proto__|__define|__lookup/gi;
const tagBlock = /<\s*(img|svg|iframe|object|embed|body|input|video|audio|source|link|meta|style|base|form|textarea|select|button|marquee|math|details|summary|a|div|span|table|noscript|template|xmp|listing|isindex)\b/gi;
const concatBlock = /'[^']*'\s*\+\s*'[^']*'|"[^"]*"\s*\+\s*"[^"]*"/g;
function decodeEntities(s) { return s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))); }
function sanitizeTitle(raw) {
  let t = String(raw || "Untitled").slice(0, 250);
  t = t.replace(evtBlock, "data-x=");
  t = decodeEntities(t);
  t = t.replace(jsBlock, "blocked");
  t = t.replace(concatBlock, "");
  t = t.replace(/\\[xu]/gi, "");
  t = t.replace(/`/g, "'");
  t = t.replace(/javascript\s*:/gi, "");
  t = t.replace(tagBlock, "&lt;$1");
  let prev; do { prev = t; t = t.replace(xssBlock, ""); } while (t !== prev);
  t = t.normalize("NFKC");
  t = t.replace(evtBlock, "data-x=");
  t = t.replace(jsBlock, "blocked");
  t = t.replace(concatBlock, "");
  t = t.replace(tagBlock, "&lt;$1");
  return t;
}
function sanitizeFilename(raw) {
  let f = String(raw || "").trim();
  if (!f) return "unnamed";
  try { f = decodeURIComponent(f); } catch {}
  f = f.replace(/[\x00-\x1f\x7f]/g, "").replace(/\\/g, "/");
  let prev; do { prev = f; f = f.replace(/\.\.\//g, ""); } while (f !== prev);
  if (/(^|\/)\.\.(\/|$)/.test(f) || /^[\/.]/.test(f)) return "unnamed";
  try { f = decodeURIComponent(f); } catch {}
  return f.slice(0, 200) || "unnamed";
}
function browser(req, res) { let id = req.cookies.browser; if (!id) { id = random(); res.cookie("browser", id, { httpOnly: true, sameSite: "lax", secure: config.cookieSecure, maxAge: 600000 }); } return id; }
app.use((req, res, next) => { const row = req.cookies.session && db.prepare("SELECT s.csrf,s.expires_at,u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>?").get(req.cookies.session, Date.now()); if (row) { req.user = row; req.csrf = row.csrf; res.locals.user = row; res.locals.csrf = row.csrf; } next(); });
const auth = (req, res, next) => req.user ? next() : res.redirect("/login");
const csrf = (req, res, next) => { const value = req.get("x-csrf-token") || req.body?._csrf; if (!req.csrf || value !== req.csrf) { if(req.file?.path)fs.rmSync(req.file.path,{force:true}); return res.status(403).send("Invalid CSRF token"); } next(); };
let activeMultipartBytes = 0;
let activeMultipartCount = 0;
const activeMultipartsByUser = new Map();
function rejectMultipart(req, res, status, message, retryAfter) {
  res.set("Connection", "close");
  if (retryAfter) res.set("Retry-After", String(retryAfter));
  res.status(status).send(message);
  res.once("finish", () => req.destroy());
}
function reserveMultipart(req, res, next) {
  if (!String(req.get("content-type") || "").toLowerCase().startsWith("multipart/form-data;")) return rejectMultipart(req, res, 415, "Multipart form data required");
  const rawLength = req.get("content-length");
  if (!rawLength || !/^\d+$/.test(rawLength)) return rejectMultipart(req, res, 411, "Content-Length required");
  const bytes = Number(rawLength);
  if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > MAX_MULTIPART_REQUEST_BYTES) return rejectMultipart(req, res, 413, "Upload request too large");
  const userId = req.user.id;
  const current = activeMultipartsByUser.get(userId) || { count: 0, bytes: 0 };
  if (current.count >= MAX_ACTIVE_MULTIPARTS_PER_USER || activeMultipartCount >= MAX_ACTIVE_MULTIPARTS || current.bytes + bytes > MAX_ACTIVE_MULTIPART_BYTES_PER_USER || activeMultipartBytes + bytes > MAX_ACTIVE_MULTIPART_BYTES) {
    return rejectMultipart(req, res, 429, "Too many uploads in progress", 5);
  }
  activeMultipartBytes += bytes;
  activeMultipartCount += 1;
  activeMultipartsByUser.set(userId, { count: current.count + 1, bytes: current.bytes + bytes });
  let released = false;
  const timer = setTimeout(() => { if (!res.writableEnded) req.destroy(); }, MULTIPART_TIMEOUT_MS);
  timer.unref();
  const release = () => {
    if (released) return;
    released = true;
    clearTimeout(timer);
    activeMultipartBytes -= bytes;
    activeMultipartCount -= 1;
    const latest = activeMultipartsByUser.get(userId);
    if (!latest || latest.count <= 1) activeMultipartsByUser.delete(userId);
    else activeMultipartsByUser.set(userId, { count: latest.count - 1, bytes: latest.bytes - bytes });
  };
  res.once("finish", release);
  res.once("close", release);
  next();
}
function access(noteId, userId) { return db.prepare("SELECT n.*, CASE WHEN n.owner_id=? THEN 'owner' ELSE s.role END role FROM notes n LEFT JOIN shares s ON s.note_id=n.id AND s.user_id=? WHERE n.id=? AND (n.owner_id=? OR s.user_id=?)").get(userId, userId, noteId, userId, userId); }
function readArchivedExport(name) { return fs.readFileSync(path.join(path.resolve("archive"), String(name || ""))); }
function listAccountNotes(userId) { return db.prepare("SELECT id,title,content FROM notes WHERE owner_id=?").all(userId); }
function attachmentUsage(userId) { return db.prepare("SELECT COUNT(*) count, COALESCE(SUM(size),0) bytes FROM attachments WHERE uploader_id=?").get(userId); }
function noteUsage(userId) { return db.prepare("SELECT COUNT(*) count, COALESCE(SUM(length(CAST(title AS BLOB))+length(CAST(content AS BLOB))),0) bytes FROM notes WHERE owner_id=?").get(userId); }
function noteSize(title, content) { return Buffer.byteLength(title) + Buffer.byteLength(content); }
function noteFields(raw) {
  const value = raw && typeof raw === "object" ? raw : {};
  return { title: String(value.title || "").slice(0, 200), content: String(value.content || "").slice(0, 100000) };
}
function canAddNotes(userId, notes) {
  const usage = noteUsage(userId);
  return usage.count + notes.length <= MAX_NOTES_PER_USER && usage.bytes + notes.reduce((sum, note) => sum + noteSize(note.title, note.content), 0) <= MAX_NOTE_BYTES_PER_USER;
}
function deleteNoteAndFiles(noteId) {
  const storedNames = db.prepare("SELECT stored_name FROM attachments WHERE note_id=?").all(noteId).map(x => x.stored_name);
  db.prepare("DELETE FROM notes WHERE id=?").run(noteId);
  clearNotePrefs(noteId);
  const root = path.resolve("uploads");
  const stillUsed = db.prepare("SELECT 1 FROM attachments WHERE stored_name=? LIMIT 1");
  for (const storedName of new Set(storedNames)) {
    if (stillUsed.get(storedName)) continue;
    const file = path.resolve(root, String(storedName));
    if (!file.startsWith(root + path.sep)) continue;
    try { fs.rmSync(file, { force: true }); } catch (err) { console.error("Attachment cleanup failed", err); }
  }
}

app.get("/health", (_q, r) => r.json({ status: "ok" }));
app.get("/login", asyncRoute(async (req, res) => res.redirect(await loginUrl(config, db, browser(req, res)))));
app.get("/register", asyncRoute(async (req, res) => res.redirect(await registerUrl(config, db, browser(req, res)))));
app.get("/auth/callback", asyncRoute(async (req, res) => { const user = await callback(config, db, browser(req, res), req.query); db.prepare("INSERT INTO users(id,username,email) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET username=excluded.username,email=excluded.email").run(user.id,user.username,user.email); const sid=random(), token=random(); db.prepare("INSERT INTO sessions VALUES(?,?,?,?)").run(sid,user.id,token,Date.now()+28800000); res.cookie("session",sid,{httpOnly:true,sameSite:"lax",secure:config.cookieSecure,maxAge:28800000}); res.redirect("/"); }));
app.post("/logout", auth, csrf, asyncRoute(async (req,res)=>{ db.prepare("DELETE FROM sessions WHERE id=?").run(req.cookies.session); res.clearCookie("session"); res.redirect(await logoutUrl(config)); }));

app.get("/", auth, (req,res)=>{ const notes=db.prepare("SELECT n.*, 'owner' role FROM notes n WHERE owner_id=? UNION SELECT n.*,s.role FROM notes n JOIN shares s ON s.note_id=n.id WHERE s.user_id=? ORDER BY updated_at DESC").all(req.user.id,req.user.id); res.render("index",{notes}); });
app.post("/notes", auth, csrf, (req,res)=>{ const nid=crypto.randomUUID(), title=sanitizeTitle(req.body.title), content=String(req.body.content||"").slice(0,100000); if(!canAddNotes(req.user.id,[{title,content}]))return res.status(413).send("Note quota exceeded"); db.transaction(()=>{ db.prepare("INSERT INTO notes(id,owner_id,title,content) VALUES(?,?,?,?)").run(nid,req.user.id,title,content); const add=db.prepare("INSERT INTO note_tags VALUES(?,?)"); for(const tag of tags(req.body.tags)) add.run(nid,tag); })(); res.redirect(`/notes/${nid}`); });
app.get("/notes/:id",auth,(req,res)=>{ const note=access(req.params.id,req.user.id); if(!note)return res.sendStatus(404); const noteTags=db.prepare("SELECT name FROM note_tags WHERE note_id=?").all(note.id).map(x=>x.name); const shares=db.prepare("SELECT s.user_id,u.username,s.role FROM shares s JOIN users u ON u.id=s.user_id WHERE s.note_id=?").all(note.id); const attachments=db.prepare("SELECT * FROM attachments WHERE note_id=?").all(note.id); note.contentHtml=security.renderContent(note.content); res.render("note",{note,tags:noteTags,shares,attachments}); });
app.post("/notes/:id",auth,csrf,(req,res)=>{ const note=access(req.params.id,req.user.id); if(!note||!security.canEdit(note.role))return res.sendStatus(403); const title=sanitizeTitle(req.body.title), content=String(req.body.content||"").slice(0,100000), usage=noteUsage(note.owner_id), oldSize=noteSize(note.title,note.content), newSize=noteSize(title,content); if(usage.bytes-oldSize+newSize>MAX_NOTE_BYTES_PER_USER&&newSize>oldSize)return res.status(413).send("Note quota exceeded"); db.transaction(()=>{ db.prepare("UPDATE notes SET title=?,content=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(title,content,note.id); db.prepare("DELETE FROM note_tags WHERE note_id=?").run(note.id); const add=db.prepare("INSERT INTO note_tags VALUES(?,?)"); for(const tag of tags(req.body.tags))add.run(note.id,tag); })(); res.redirect("/"); });
app.post("/notes/:id/delete",auth,csrf,(req,res)=>{ const note=access(req.params.id,req.user.id); if(!note||!security.canManage(note.role))return res.sendStatus(403); deleteNoteAndFiles(note.id); res.redirect("/"); });
app.post("/notes/:id/share",auth,csrf,(req,res)=>{ const note=access(req.params.id,req.user.id); if(!note||!security.canManage(note.role))return res.sendStatus(403); const target=db.prepare("SELECT id FROM users WHERE username=?").get(String(req.body.username)); if(!target){ res.redirect(`/notes/${note.id}`); return; } db.prepare("INSERT INTO shares(note_id,user_id,role) VALUES(?,?,?) ON CONFLICT(note_id,user_id) DO UPDATE SET role=excluded.role").run(note.id,target.id,['viewer','editor'].includes(req.body.role)?req.body.role:'viewer'); res.redirect(`/notes/${note.id}`); });
app.patch("/api/notes/:id/shares/:userId",auth,csrf,(req,res)=>{ const note=access(req.params.id,req.user.id); if(!note)return res.sendStatus(404); const existing=db.prepare("SELECT role FROM shares WHERE note_id=? AND user_id=?").get(note.id,req.params.userId); if(!existing)return res.sendStatus(404); const role=String(req.body.role); if(!security.mayChangeShare(req.user,note,existing.role,role,req.params.userId))return res.sendStatus(403); db.prepare("UPDATE shares SET role=? WHERE note_id=? AND user_id=?").run(role,note.id,req.params.userId); res.json({role}); });
app.patch("/api/notes/:id/prefs",auth,csrf,(req,res)=>{ const note=access(req.params.id,req.user.id); if(!note)return res.sendStatus(404); const prefs=updatePrefs(req.user.id,note.id,req.body||{}); if(!prefs)return res.status(413).send("Preference limit exceeded"); res.json(prefs); });
app.post("/notes/:id/attachments",auth,reserveMultipart,upload.single("file"),csrf,(req,res)=>{ const note=access(req.params.id,req.user.id); if(!note||!security.canEdit(note.role)||!req.file){if(req.file?.path)fs.rmSync(req.file.path,{force:true});return res.sendStatus(403);} const usage=attachmentUsage(req.user.id); if(usage.count>=MAX_ATTACHMENTS_PER_USER||usage.bytes+req.file.size>MAX_ATTACHMENT_BYTES_PER_USER){fs.rmSync(req.file.path,{force:true});return res.status(413).send("Attachment quota exceeded");} const original=sanitizeFilename(req.file.originalname); const attId=crypto.randomUUID(); const dest=path.resolve("uploads",attId); fs.copyFileSync(req.file.path,dest); fs.rmSync(req.file.path,{force:true}); db.prepare("INSERT INTO attachments(id,note_id,stored_name,original_name,mime_type,size,uploader_id) VALUES(?,?,?,?,?,?,?)").run(attId,note.id,attId,original,req.file.mimetype,req.file.size,req.user.id); res.redirect(`/notes/${note.id}`); });
app.get("/attachments/:id",auth,(req,res)=>{ const a=db.prepare("SELECT a.* FROM attachments a WHERE a.id=?").get(req.params.id); if(!a||!access(a.note_id,req.user.id))return res.sendStatus(404); res.type("application/octet-stream"); res.set("Content-Disposition",`attachment; filename*=UTF-8''${encodeURIComponent(a.original_name)}`); res.sendFile(path.resolve("uploads",a.stored_name)); });
app.post("/backup/export",auth,csrf,(req,res)=>{ const filterTags=tags(req.body.tags); let rows; try { rows=security.exportRows(db,req.user.id,filterTags,sortGuard(req.body.sort)); } catch { rows=security.exportRows(db,req.user.id,filterTags,"updated_at"); } const encrypted=security.encryptBackup(config.backupKey,Buffer.from(JSON.stringify({owner:req.user.id,notes:rows}))); res.type("application/octet-stream").attachment("notes.backup").send(encrypted); });
app.post("/backup/import",auth,reserveMultipart,upload.single("backup"),csrf,(req,res,next)=>{ try { if(!req.file)return res.status(400).send("Backup required"); const plain=security.decryptBackup(config.backupKey,fs.readFileSync(req.file.path)); let parsed; try{parsed=JSON.parse(plain.toString("utf8"));}catch{return res.status(400).send("Backup could not be processed");} if(!Array.isArray(parsed.notes)||parsed.owner!==req.user.id)return res.status(400).send("Backup could not be processed"); if(parsed.notes.length>MAX_NOTES_PER_USER)return res.status(413).send("Note quota exceeded"); const restored=parsed.notes.map(noteFields); if(!canAddNotes(req.user.id,restored))return res.status(413).send("Note quota exceeded"); const insert=db.prepare("INSERT INTO notes(id,owner_id,title,content) VALUES(?,?,?,?)"); db.transaction(()=>{for(const n of restored)insert.run(crypto.randomUUID(),req.user.id,n.title,n.content);})(); res.redirect("/"); } catch(e){next(e);} finally { if(req.file)fs.rmSync(req.file.path,{force:true}); } });
app.use((err,req,res,_next)=>{ console.error(err); res.status(err.status||500).render("error",{message:err.status?err.message:"Internal server error"}); });
app.listen(port,()=>console.log(`Notes listening on ${config.publicUrl}`));
