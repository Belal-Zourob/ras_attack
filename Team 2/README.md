# NoteVault (vulnerable)

A web-based note-sharing application: a Next.js frontend, a Fastify API, PostgreSQL and Keycloak (OAuth 2.0 / OpenID Connect).

## Services and ports

| Service    | URL                           | Notes                               |
| ---------- | ----------------------------- | ----------------------------------- |
| Web app    | http://localhost:3100         | Next.js, proxies `/api/*` to the API |
| API        | http://localhost:4100         | Fastify, `GET /health`              |
| PostgreSQL | http://localhost:5433                | user `notes` / password `notes`|
| Keycloak   | http://localhost:8180         | admin console: `admin` / `admin`    |
| Mailpit    | http://localhost:8125         | catches outgoing e-mail (SMTP 1125) |

Keycloak imports the `notes` realm from `keycloak/notes-realm.json` on first start. Test users: `alice` / `alice`, `bob` / `bob` and `mallory` / `mallory`.

## Run with Docker (recommended)

Requirements: Docker with Docker Compose v2.

```bash
docker compose up --build
```

Then open http://localhost:3100. Stop with `docker compose down` (add `-v` to also delete the database and uploads).

### Production configuration

The compose file is a local demo stack: it uses the dev client secret from the realm, a dev session secret and plain http, and sets `ALLOW_DEV_DEFAULTS=true` to allow that. Without that flag the API refuses to start under `NODE_ENV=production` (the default in the Docker image) unless `OIDC_CLIENT_SECRET` and `SESSION_SECRET` are set to non-default values, session cookies are `Secure`, and the OIDC issuer uses https. PostgreSQL and the API port are published on `127.0.0.1` only; override the Keycloak admin account with `KC_ADMIN_USERNAME` / `KC_ADMIN_PASSWORD`.

### Keycloak (out of scope)

We considered the identity provider's own hardening but left it unchanged, because we treated Keycloak as outside the scope of this assignment (the application code and its integration with the IdP). The realm in `keycloak/notes-realm.json` and the `keycloak` service in `docker-compose.yml` are therefore still demo settings. A real deployment should at least:

- enable brute-force detection (`bruteForceProtected`, with a sensible `failureFactor`) and set a `passwordPolicy` (minimum length, `notUsername`, `notEmail`);
- disable self-registration (`registrationAllowed`) unless it is needed;
- not use the default `admin` / `admin` account: set `KC_ADMIN_USERNAME` / `KC_ADMIN_PASSWORD` and do not publish port 8080 on all interfaces;
- run Keycloak in production mode (`start` instead of `start-dev`) behind https.

## Project layout

```
apps/web       Next.js frontend (App Router)
apps/api       Fastify API (TypeScript), Drizzle schema in src/db/schema.ts
packages/ui    Shared React components + Storybook (pnpm storybook -> http://localhost:6006)
keycloak/      Realm import for the identity provider
```
