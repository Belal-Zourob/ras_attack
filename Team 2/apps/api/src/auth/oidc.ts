import * as client from 'openid-client'
import { config } from '../config.js'

let configuration: client.Configuration | undefined

/**
 * Discovers the OpenID Provider metadata once and caches the configuration.
 * `allowInsecureRequests` is only enabled for the local http Keycloak outside
 * production (see `config.oidc.allowInsecureRequests`); openid-client then
 * trusts the transport for the ID token, so production requires https.
 */
export async function getOidcConfig(): Promise<client.Configuration> {
  if (configuration) return configuration
  configuration = await client.discovery(
    new URL(config.oidc.issuer),
    config.oidc.clientId,
    config.oidc.clientSecret,
    undefined,
    config.oidc.allowInsecureRequests ? { execute: [client.allowInsecureRequests] } : undefined,
  )
  return configuration
}

export interface LoginChallenge {
  authorizationUrl: string
  state: string
  nonce: string
  codeVerifier: string
}

export async function createLoginChallenge(): Promise<LoginChallenge> {
  const oidc = await getOidcConfig()
  const codeVerifier = client.randomPKCECodeVerifier()
  const codeChallenge = await client.calculatePKCECodeChallenge(codeVerifier)
  const state = client.randomState()
  const nonce = client.randomNonce()

  const authorizationUrl = client
    .buildAuthorizationUrl(oidc, {
      redirect_uri: config.oidc.redirectUri,
      scope: config.oidc.scope,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state,
      nonce,
    })
    .href

  return { authorizationUrl, state, nonce, codeVerifier }
}

export interface Tokens {
  claims: { sub: string; preferred_username?: string; email?: string; name?: string }
  idToken: string
}

export async function exchangeCode(
  currentUrl: URL,
  expected: { state: string; nonce: string; codeVerifier: string },
): Promise<Tokens> {
  const oidc = await getOidcConfig()
  const response = await client.authorizationCodeGrant(oidc, currentUrl, {
    pkceCodeVerifier: expected.codeVerifier,
    expectedState: expected.state,
    expectedNonce: expected.nonce,
    idTokenExpected: true,
  })
  const claims = response.claims()
  if (!claims?.sub) throw new Error('ID token did not contain a subject')
  return {
    claims: claims as Tokens['claims'],
    idToken: response.id_token!,
  }
}

export async function buildLogoutUrl(idToken: string): Promise<string> {
  const oidc = await getOidcConfig()
  return client
    .buildEndSessionUrl(oidc, {
      post_logout_redirect_uri: config.oidc.postLogoutRedirectUri,
      id_token_hint: idToken,
    })
    .href
}
