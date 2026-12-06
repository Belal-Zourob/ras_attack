# Exploit scripts — Part D

Proof-of-concept scripts for the 24 findings in [`../vulnerabilities.md`](../vulnerabilities.md).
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

## Results of the runs (2026-12-03; Team 4 re-run live on 2026-12-06)

| Team | Scripts | `[VULNERABLE]` | `[NOT VULNERABLE]` | `[INCONCLUSIVE]` |
|---|---|---|---|---|
| 1 — `secure-notes` | 5 | 5 | 0 | 0 |
| 2 — `notevault` | 5 | 1 | 0 | 4 |
| 3 — `mysite` | 8 | 8 | 0 | 0 |
| 4 — `ciphervault` | 6 | 6 | 0 | 0 |
| **Total** | **24** | **20** | **0** | **4** |

Teams 1 and 3 were deployed natively and every finding was exercised live; the Team 1 scripts
in `team1/secure-notes/attack/` log in through Keycloak like a browser (helper `_t1.py`). Team 4 was deployed
locally (its own Docker Compose file, Keycloak realm `team04`) and every finding was exercised live
with the scripts in `team4/ciphervault/attack/`. Team 2 could not be deployed here (Docker,
PostgreSQL and the Keycloak IdP were unavailable), so its scripts verify every code condition
offline and report `[INCONCLUSIVE]` for the leg that needs HTTP.

## Requirements

| Team | Needs |
|---|---|
| 1 | Python 3, standard library only; a running Team 1 instance and Keycloak accounts (realm `team01`). Optional: `playwright` for `t1-01 --browser` |
| 2 | Python 3; `cryptography` for `t2-03` only |
| 3 | Python 3, standard library only |
| 4 | Python 3, standard library only; a running Team 4 instance and two Keycloak accounts. Optional: `playwright` for `t4-01 --browser`, `cryptography` for `t4-05 --passphrase` |

## Scope rules observed

* No script uses any value from a `.env` file. The assignment places application secrets out of
  scope (§3.4), and the two backup-encryption findings (T1-05, T4-05) recover plaintext **without**
  the key, which is the point.
* No denial-of-service demonstrations (§3.1).
* No script classifies a finding as intended or unintended (§4.3).
* Destructive operations are not performed: `t2-02` reports the arbitrary-file-delete leg and does
  not execute it, and the default read target is `/etc/hostname`, not a credential file.
* `t1-03` pollutes `Object.prototype` process-wide. The script resets the flag at the end, but
  restart the Team 1 application after running it; the script says so in its output.

## Shared helpers

| File | Purpose |
|---|---|
| `_lib/rsbd.py` | HTTP client, cookie handling, verdict/evidence printing, offline source assertions |
