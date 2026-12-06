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

## Results of the runs (live, 2026-12-06/07)

| Team | Scripts | `[VULNERABLE]` | `[NOT VULNERABLE]` | `[INCONCLUSIVE]` |
|---|---|---|---|---|
| 1 — `secure-notes` | 5 | 5 | 0 | 0 |
| 2 — `notevault` | 5 | 5 | 0 | 0 |
| 3 — `mysite` | 8 | 8 | 0 | 0 |
| 4 — `ciphervault` | 6 | 6 | 0 | 0 |
| **Total** | **24** | **24** | **0** | **0** |

Every script lives in an `attack/` folder per team, logs in like a browser (no database access)
and attacks the running application over HTTP:

| Team | Folder | Helper | Login |
|---|---|---|---|
| 1 | `team1/secure-notes/attack/` | `_t1.py` | Keycloak (realm `team01`) |
| 2 | `team2/notevault/attack/` | `_t2.py` | Keycloak (realm `notes`), web app on port 3100 |
| 3 | `team3/mysite/attack/` | `_t3.py` | local Django form `/login/` or Keycloak SSO (`--login auto`), app on port 8000 |
| 4 | `team4/ciphervault/attack/` | `_t4browser.py` | Keycloak (realm `team04`) |

All scripts support `--browser` / `--headed` / `--keep-open` (screenshots in
`screenshots/<finding>/`) where there is something to see; several support `--step` (wait for Enter
between steps).

## Requirements

| Team | Needs |
|---|---|
| 1 | Python 3, standard library only; a running Team 1 instance and Keycloak accounts (realm `team01`). Optional: `playwright` for `t1-01 --browser` |
| 2 | Python 3, standard library only; a running Team 2 stack (web app on port 3100, its own Keycloak with `alice`, `bob`, `mallory`). Optional: `playwright` for `--browser` |
| 3 | Python 3, standard library only; a running Team 3 instance (`cd "Team 3" && docker compose up --build`, port 8000) and one or two accounts (local `/signup/` or Keycloak SSO). `t3-06`/`t3-07` need `DEBUG` truthy, which the documented `DEBUG=False` gives. Optional: `playwright` for `--browser` |
| 4 | Python 3, standard library only; a running Team 4 instance and two Keycloak accounts. Optional: `playwright` for `t4-01 --browser`, `cryptography` for `t4-05 --passphrase` |

## Scope rules observed

* No script uses any value from a `.env` file. The assignment places application secrets out of
  scope (§3.4), and the two backup-encryption findings (T1-05, T4-05) recover plaintext **without**
  the key, which is the point.
* No denial-of-service demonstrations (§3.1).
* No script classifies a finding as intended or unintended (§4.3).
* Destructive operations are not performed: `t2-02` demonstrates the file read only and does not
  execute the delete leg; its default read target is `/etc/passwd` (no password hashes).
* `t1-03` pollutes `Object.prototype` process-wide. The script resets the flag at the end, but
  restart the Team 1 application after running it; the script says so in its output.

## Shared helpers

| File | Purpose |
|---|---|
| `team1/secure-notes/attack/_t1.py` | Team 1: Keycloak login, notes, shares, backups, browser |
| `team2/notevault/attack/_t2.py` | Team 2: Keycloak login, API calls, backups, browser |
| `team3/mysite/attack/_t3.py` | Team 3: local/SSO login, notes, shares, vault, browser |
| `team4/ciphervault/attack/_t4browser.py` | Team 4: browser (Playwright) support |
