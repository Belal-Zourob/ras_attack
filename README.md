# Exploit scripts — Part D

Proof-of-concept scripts for the 34 findings in [`../vulnerabilities.md`](../vulnerabilities.md).
Each script has a `.md` beside it with its own prerequisites, command line, expected output and
verification status. The **Exploit** column of every table in §2 of `vulnerabilities.md` links to
both.

## Verdict protocol

Every script prints one verdict line and exits with a matching code, so the whole set can be
re-run against the hardened versions later and the result read mechanically:

| Exit | Verdict | Meaning |
|---|---|---|
| `0` | `[VULNERABLE]` | the demonstration succeeded |
| `1` | `[NOT VULNERABLE]` | it ran and the defect was not independently exploitable |
| `2` | `[INCONCLUSIVE]` | it could not be completed; the printed reason says why |

Every script prints its evidence as it goes and includes at least one **negative control**, so a
positive result cannot be explained by the harness.

## Results of the run on 2026-12-03

| Team | Scripts | `[VULNERABLE]` | `[NOT VULNERABLE]` | `[INCONCLUSIVE]` |
|---|---|---|---|---|
| 1 — `secure-notes` | 9 | 7 | 2 | 0 |
| 2 — `notevault` | 8 | 1 | 3 | 4 |
| 3 — `mysite` | 10 | 8 | 2 | 0 |
| 4 — `ciphervault` | 8 | 3 | 2 | 3 |
| **Total** | **35** | **19** | **9** | **7** |

Teams 1 and 3 were deployed natively and every finding was exercised live. Teams 2 and 4 could not
be deployed here (Docker, Maven, PostgreSQL and the external Keycloak IdP were all unavailable), so
their scripts verify every code condition offline and report `[INCONCLUSIVE]` for the leg that needs
HTTP. Team 4's crypto, sanitizer, query and ACL findings are demonstrated by **compiling and running
Team 4's own classes**, not by re-implementing them.

## Requirements

| Team | Needs |
|---|---|
| 1 | Node.js 22 (no npm packages) |
| 2 | Python 3; `cryptography` for `t2-03` only |
| 3 | Python 3, standard library only |
| 4 | Python 3 and a JDK 21 (`--jdk`, `$RSBD_JDK` or `$JAVA_HOME`) |

## Scope rules observed

* No script uses any value from a `.env` file. The assignment places application secrets out of
  scope (§3.4), and the two backup-encryption findings (T1-05, T4-05) recover plaintext **without**
  the key, which is the point.
* No denial-of-service demonstrations (§3.1). Where a defect has a DoS-adjacent consequence —
  T2-07's orphaned blobs — it is recorded as a data-handling defect and not pursued as a DoS.
* No script classifies a finding as intended or unintended (§4.3).
* Destructive operations are not performed: `t2-02` reports the arbitrary-file-delete leg and does
  not execute it, and the default read target is `/etc/hostname`, not a credential file.
* `t1-03` pollutes `Object.prototype` process-wide. Restart the Team 1 application after running
  it; the script says so in its output.

## Shared helpers

| File | Purpose |
|---|---|
| `_lib/rsbd.py` | HTTP client, cookie handling, verdict/evidence printing, offline source assertions |
| `_lib/t1.mjs` | the same for the Node scripts, plus Team 1 session handling |
| `_lib/javaharness.py` | stubs Spring's two annotations and compiles Team 4's shipped sources verbatim, checksummed against the originals |
