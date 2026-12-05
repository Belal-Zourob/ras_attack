try {
  process.loadEnvFile('.env')
} catch {
  // No .env file: rely on the environment (e.g. docker compose).
}

function env(name: string, fallback: string): string {
  return process.env[name] ?? fallback
}

// Production refuses the public dev defaults below. The docker-compose demo
// stack runs the production build on plain http with the dev realm, so it opts
// in explicitly with ALLOW_DEV_DEFAULTS=true; a real deployment never does.
const production = process.env.NODE_ENV === 'production'
const devDefaultsAllowed = !production || env('ALLOW_DEV_DEFAULTS', 'false') === 'true'

/** Like `env`, but in production the dev value is only accepted after an explicit opt-in. */
function secret(name: string, devValue: string): string {
  const value = process.env[name]
  if (!devDefaultsAllowed && (!value || value === devValue)) {
    throw new Error(`${name} must be set to a non-default value when NODE_ENV=production`)
  }
  return value ?? devValue
}

const secureCookies = env('SESSION_SECURE_COOKIES', devDefaultsAllowed ? 'false' : 'true') === 'true'
if (!devDefaultsAllowed && !secureCookies) {
  throw new Error('SESSION_SECURE_COOKIES cannot be false when NODE_ENV=production')
}

const issuer = env('OIDC_ISSUER', 'http://localhost:8180/realms/notes')

export const config = {
  port: Number(env('PORT', '4100')),
  host: env('HOST', '0.0.0.0'),
  webOrigin: env('WEB_ORIGIN', 'http://localhost:3100'),
  databaseUrl: env('DATABASE_URL', 'postgres://notes:notes@localhost:5433/notes'),
  uploadDir: env('UPLOAD_DIR', './uploads'),
  oidc: {
    issuer,
    clientId: env('OIDC_CLIENT_ID', 'notes-web'),
    clientSecret: secret('OIDC_CLIENT_SECRET', 'notes-web-dev-secret'),
    redirectUri: env('OIDC_REDIRECT_URI', 'http://localhost:3100/api/auth/callback'),
    postLogoutRedirectUri: env('OIDC_POST_LOGOUT_REDIRECT_URI', 'http://localhost:3100/'),
    scope: env('OIDC_SCOPE', 'openid profile email'),
    // openid-client refuses a plain-http issuer unless told otherwise. Over http
    // nothing protects the ID token, so only the local dev Keycloak may use it.
    allowInsecureRequests: devDefaultsAllowed && new URL(issuer).protocol === 'http:',
  },
  session: {
    secret: secret('SESSION_SECRET', 'dev-session-secret-change-me-0123456789abcdef'),
    cookieName: env('SESSION_COOKIE_NAME', 'notes_session'),
    // Cookies are only sent over HTTPS when this is true; false only for local http.
    secureCookies,
  },
}
