import cookie from '@fastify/cookie'
import session from '@fastify/session'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import { config } from '../config.js'

export interface SessionUser {
  id: string
  username: string
  email: string | null
}

export interface PendingLogin {
  state: string
  nonce: string
  codeVerifier: string
  returnTo: string
}

declare module 'fastify' {
  interface Session {
    user?: SessionUser
    pendingLogin?: PendingLogin
    idToken?: string
  }
  interface FastifyInstance {
    requireUser: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
  interface FastifyRequest {
    currentUser: SessionUser
  }
}

export const authPlugin: FastifyPluginAsync = fp(async (app) => {
  await app.register(cookie)
  await app.register(session, {
    secret: config.session.secret,
    cookieName: config.session.cookieName,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.session.secureCookies,
      path: '/',
      maxAge: 60 * 60 * 8 * 10000,
    },
    saveUninitialized: false,
  })

  app.decorate('requireUser', async (request: FastifyRequest, reply: FastifyReply) => {
    const user = request.session.user
    if (!user) {
      await reply.code(401).send({ error: 'Authentication required' })
      return
    }
    request.currentUser = user
  })
})
