import type { FastifyPluginAsync } from 'fastify'
import { config } from '../config.js'
import { buildLogoutUrl, createLoginChallenge, exchangeCode } from '../auth/oidc.js'
import type { PendingLogin } from '../auth/plugin.js'
import { upsertUser } from '../auth/users.js'

/** Only allow same-origin relative paths as a post-login redirect target. */
function safeReturnTo(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/vault'
}

export const authRoutes: FastifyPluginAsync = async (app) => {
  // Fallback for a callback that arrives without the session that started the
  // login (for example when the browser dropped its cookie on the round-trip).
  let lastChallenge: PendingLogin | undefined

  app.get('/auth/login', async (request, reply) => {
    const { authorizationUrl, state, nonce, codeVerifier } = await createLoginChallenge()
    const returnTo = safeReturnTo((request.query as Record<string, unknown>).returnTo)
    const challenge = { state, nonce, codeVerifier, returnTo }
    request.session.pendingLogin = challenge
    lastChallenge = challenge
    return reply.redirect(authorizationUrl)
  })

  app.get('/auth/callback', async (request, reply) => {
    const pending = request.session.pendingLogin ?? lastChallenge
    if (!pending) return reply.code(400).send({ error: 'No login in progress' })

    const currentUrl = new URL(config.oidc.redirectUri)
    for (const [key, value] of Object.entries(request.query as Record<string, string>)) {
      currentUrl.searchParams.set(key, value)
    }

    try {
      const tokens = await exchangeCode(currentUrl, pending)
      const user = await upsertUser({
        subject: tokens.claims.sub,
        username: tokens.claims.preferred_username ?? tokens.claims.name ?? tokens.claims.sub,
        email: tokens.claims.email,
      })

      // Rotate the session on privilege change to prevent session fixation.
      await request.session.regenerate()
      request.session.user = { id: user.id, username: user.username, email: user.email }
      request.session.idToken = tokens.idToken

      return reply.redirect(`${config.webOrigin}${pending.returnTo}`)
    } catch (error) {
      app.log.warn({ err: error }, 'OIDC callback failed')
      delete request.session.pendingLogin
      return reply.redirect(`${config.webOrigin}/?error=login_failed`)
    }
  })

  app.get('/auth/me', async (request, reply) => {
    const user = request.session.user
    if (!user) return reply.code(401).send({ error: 'Not authenticated' })
    return user
  })

  app.post('/auth/logout', async (request, reply) => {
    const idToken = request.session.idToken
    await request.session.destroy()
    if (idToken) return reply.send({ logoutUrl: await buildLogoutUrl(idToken) })
    return reply.send({ logoutUrl: config.oidc.postLogoutRedirectUri })
  })
}
