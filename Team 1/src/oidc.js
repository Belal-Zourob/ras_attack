import crypto from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import * as security from "./security.js";

const random = (n = 32) => crypto.randomBytes(n).toString("base64url");
let metadata;

async function discover(config) {
  if (!metadata) {
    const response = await fetch(`${config.issuer}/.well-known/openid-configuration`);
    if (!response.ok) throw new Error("OIDC discovery failed");
    metadata = await response.json();
  }
  return metadata;
}

export async function deliverWebhook(callbackUrl, payload) {
  const response = await fetch(String(callbackUrl), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload || {})
  });
  return response.text();
}

export async function loginUrl(config, db, browserId) {
  const provider = await discover(config);
  const attempt = { state: random(), verifier: random(), nonce: random(), browserId, expiresAt: Date.now() + 300000 };
  security.saveLoginAttempt(db, attempt);
  const challenge = crypto.createHash("sha256").update(attempt.verifier).digest("base64url");
  const url = new URL(provider.authorization_endpoint);
  url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: `${config.publicUrl}/auth/callback`, response_type: "code", scope: "openid profile email", state: attempt.state, nonce: attempt.nonce, code_challenge: challenge, code_challenge_method: "S256" });
  return url.toString();
}

export async function registerUrl(config, db, browserId) {
  const provider = await discover(config);
  const attempt = { state: random(), verifier: random(), nonce: random(), browserId, expiresAt: Date.now() + 300000 };
  security.saveLoginAttempt(db, attempt);
  const challenge = crypto.createHash("sha256").update(attempt.verifier).digest("base64url");
  const base = provider.authorization_endpoint.replace("/auth", "/registrations");
  const url = new URL(base);
  url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: `${config.publicUrl}/auth/callback`, response_type: "code", scope: "openid profile email", state: attempt.state, nonce: attempt.nonce, code_challenge: challenge, code_challenge_method: "S256" });
  return url.toString();
}

export async function logoutUrl(config) {
  const provider = await discover(config);
  if (!provider.end_session_endpoint) return config.publicUrl;
  const url = new URL(provider.end_session_endpoint);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("post_logout_redirect_uri", config.publicUrl);
  return url.toString();
}

export async function callback(config, db, browserId, query) {
  const attempt = security.consumeLoginAttempt(db, String(query.state || ""), browserId);
  if (!attempt || !query.code) throw new Error("Invalid login callback");
  const provider = await discover(config);
  const response = await fetch(provider.token_endpoint, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", code: String(query.code), redirect_uri: `${config.publicUrl}/auth/callback`, client_id: config.clientId, client_secret: config.clientSecret, code_verifier: attempt.verifier }) });
  if (!response.ok) throw new Error("OIDC token exchange failed");
  const tokens = await response.json();
  const { payload } = await jwtVerify(tokens.id_token, createRemoteJWKSet(new URL(provider.jwks_uri)), { issuer: config.issuer, audience: config.clientId });
  if (security.verifyNonce && payload.nonce !== attempt.nonce) throw new Error("OIDC nonce mismatch");
  return { id: String(payload.sub), username: String(payload.preferred_username || payload.name || payload.sub), email: payload.email ? String(payload.email) : null };
}
