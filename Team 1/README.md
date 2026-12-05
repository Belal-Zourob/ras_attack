# Secure Notes — vulnerable version

A note-sharing web app with OIDC authentication via Keycloak.

## Quick start

```sh
docker compose up --build
```

Open http://localhost:3000. Login happens via Keycloak.

## Test accounts

| Username    | Password    |
|-------------|-------------|
| testuser1   | testuser1   |
| testuser2   | testuser2   |

## Configuration

The `.env` file is included and pre-configured — no changes needed.

OIDC authentication uses the shared Keycloak at `idp.rsbd.securitybydesign.top/realms/team01`.

## Functionality

- OIDC login and personal vault provisioning
- Create, read, update and delete notes (up to 500 notes and 10 MiB of title/content data per user)
- Comma-separated tags
- File attachments (max 5 MiB each, 100 files and 100 MiB per uploading user, served as downloads)
- Share notes with other users as viewer or editor
- Encrypted backup export and import

Data is stored in Docker volumes. Deleting a note also removes its in-scope attachment files.
