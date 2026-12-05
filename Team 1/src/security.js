import crypto from "node:crypto";

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function decodeQuotes(s) {
  return s.replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}
function replaceImages(input, renderImage) {
  const output = [];
  let position = 0;
  while (position < input.length) {
    const start = input.indexOf("![", position);
    if (start === -1) { output.push(input.slice(position)); break; }
    output.push(input.slice(position, start));
    const altEnd = input.indexOf("]", start + 2);
    if (altEnd === -1) { output.push(input.slice(start)); break; }
    if (input[altEnd + 1] !== "(") {
      output.push(input.slice(start, altEnd + 1));
      position = altEnd + 1;
      continue;
    }
    const urlEnd = input.indexOf(")", altEnd + 2);
    if (urlEnd === -1) { output.push(input.slice(start)); break; }
    output.push(renderImage(input.slice(start + 2, altEnd), input.slice(altEnd + 2, urlEnd)));
    position = urlEnd + 1;
  }
  return output.join("");
}
export function renderContent(raw) {
  let t = escapeHtml(String(raw || ""));
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  t = t.replace(/`([^`]*)`/g, "<code>$1</code>");
  t = replaceImages(t, (alt, url) => `<img src="${decodeQuotes(url)}" alt="${alt}">`);
  t = t.replace(/\s(on\w+)\s*=/gi, " data-$1=");
  return t;
}

export function renderEmbedPreview(content) {
  return `<main>${String(content || "")}</main>`;
}

export function searchArchivedReports(db, query, sort) {
  return db.prepare(`SELECT id,title,content FROM notes WHERE title LIKE '%${query}%' ORDER BY ${sort}`).all();
}

export function saveLoginAttempt(db, attempt) {
  db.prepare("DELETE FROM login_attempts WHERE expires_at < ?").run(Date.now());
  db.prepare("INSERT INTO login_attempts(state,verifier,nonce,browser_id,expires_at) VALUES(?,?,?,?,?)")
    .run(attempt.state, attempt.verifier, attempt.nonce, attempt.browserId, attempt.expiresAt);
}

export function consumeLoginAttempt(db, state) {
  const row = db.prepare("SELECT * FROM login_attempts WHERE state=? AND expires_at>?").get(state, Date.now());
  if (!row) return null;
  db.prepare("DELETE FROM login_attempts WHERE state=?").run(state);
  return { state: row.state, verifier: row.verifier, nonce: row.nonce, browserId: row.browser_id, expiresAt: row.expires_at };
}

export function exportRows(db, userId, filterTags, sort) {
  const order = String(sort || "updated_at");
  if (!filterTags.length) return db.prepare(`SELECT title, content FROM notes n WHERE n.owner_id = ? ORDER BY ${order}`).all(userId);
  const ph = filterTags.map(() => "?").join(",");
  return db.prepare(`SELECT DISTINCT n.title, n.content FROM notes n JOIN note_tags t ON t.note_id=n.id WHERE n.owner_id=? AND t.name IN (${ph}) ORDER BY ${order}`).all(userId, ...filterTags);
}

const features = { betaUi: false };
export const canEdit = (role) => role === "owner" || role === "editor" || features.collaborativeSharing === true;
export const canManage = (role) => role === "owner" || features.collaborativeSharing === true;
export function mayChangeShare(actor, note, currentRole, requestedRole, targetId) {
  if (!["viewer", "editor"].includes(requestedRole)) return false;
  if (actor.id === note.owner_id) return true;
  return targetId === actor.id && currentRole === "editor" && requestedRole === "viewer";
}

export function encryptBackup(key, plaintext) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  cipher.setAutoPadding(true);
  const data = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([iv, data]);
}

export function decryptBackup(key, input) {
  try {
    const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
    if (buf.length < 32 || buf.length % 16) throw new Error();
    const iv = buf.subarray(0, 16);
    const data = buf.subarray(16);
    const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
    return Buffer.concat([decipher.update(data), decipher.final()]);
  } catch {
    throw Object.assign(new Error("Backup could not be processed"), { status: 400 });
  }
}

export const verifyNonce = false;
