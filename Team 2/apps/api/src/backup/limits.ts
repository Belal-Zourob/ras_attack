/**
 * Request budgets and a cap on concurrent key derivations.
 *
 * scrypt is deliberately expensive: one derivation with the default parameters
 * allocates 128 MiB and keeps a worker busy for a few hundred milliseconds.
 * Without a budget a handful of requests is enough to starve the process, and
 * the import endpoint would hand an attacker a free passphrase oracle. This is
 * resource protection, not a cryptographic control: it never makes a backup
 * file harder to read.
 */

const WINDOW_MS = 60_000
const BUDGET = { export: 10, import: 5 } as const

export type RateLimitedAction = keyof typeof BUDGET

/** user -> action -> timestamps of the attempts inside the current window. */
const attempts = new Map<string, number[]>()
const MAX_TRACKED_USERS = 10_000

const bucketKey = (userId: string, action: RateLimitedAction) => `${action}:${userId}`

function sweep(now: number): void {
  if (attempts.size <= MAX_TRACKED_USERS) return
  for (const [key, timestamps] of attempts) {
    if (timestamps.every((time) => now - time >= WINDOW_MS)) attempts.delete(key)
  }
}

/**
 * Records an attempt and returns the seconds to wait when the user is over
 * budget. Attempts are counted before the work starts, so a wrong passphrase
 * costs the attacker exactly as much as a correct one.
 */
export function rateLimit(userId: string, action: RateLimitedAction): number | undefined {
  const now = Date.now()
  sweep(now)

  const key = bucketKey(userId, action)
  const timestamps = (attempts.get(key) ?? []).filter((time) => now - time < WINDOW_MS)

  if (timestamps.length >= BUDGET[action]) {
    attempts.set(key, timestamps)
    return Math.max(1, Math.ceil((timestamps[0]! + WINDOW_MS - now) / 1000))
  }

  timestamps.push(now)
  attempts.set(key, timestamps)
  return undefined
}

const MAX_CONCURRENT_KDF = 2
let active = 0
const waiting: Array<() => void> = []

/** Keeps at most MAX_CONCURRENT_KDF scrypt derivations alive at the same time. */
export async function withScryptSlot<T>(work: () => Promise<T>): Promise<T> {
  while (active >= MAX_CONCURRENT_KDF) {
    await new Promise<void>((resolve) => waiting.push(resolve))
  }
  active += 1
  try {
    return await work()
  } finally {
    active -= 1
    waiting.shift()?.()
  }
}
