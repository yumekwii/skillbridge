import { createHash } from 'node:crypto'

export const LOGIN_LIMIT_POLICY = Object.freeze({
  windowMs: 15 * 60 * 1000,
  accountFailedAttempts: 5,
  deviceFailedAttempts: 30,
})

// Account identifiers are normalized for case-insensitive email matching.
// Device tokens remain case-sensitive random values from an HttpOnly cookie.
export function hashLoginIdentifier(scope, value) {
  const rawValue = String(value ?? '').trim()
  const normalizedValue = scope === 'account' ? rawValue.toLowerCase() : rawValue
  return createHash('sha256').update(`${scope}:${normalizedValue}`).digest('hex')
}

export function isValidLoginDeviceToken(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(value)
}

export function evaluateLoginLimits({ accountCounter, deviceCounter, now = new Date() }) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime()
  const blockedCounters = []

  if (accountCounter && Number(accountCounter.count) >= LOGIN_LIMIT_POLICY.accountFailedAttempts) {
    const expiry = new Date(accountCounter.expiresAt).getTime()
    if (expiry > nowMs) blockedCounters.push(expiry)
  }

  if (deviceCounter && Number(deviceCounter.count) >= LOGIN_LIMIT_POLICY.deviceFailedAttempts) {
    const expiry = new Date(deviceCounter.expiresAt).getTime()
    if (expiry > nowMs) blockedCounters.push(expiry)
  }

  const blocked = blockedCounters.length > 0
  const latestExpiry = blocked ? Math.max(...blockedCounters) : nowMs
  return {
    blocked,
    retryAfterSeconds: blocked ? Math.max(1, Math.ceil((latestExpiry - nowMs) / 1000)) : 0,
  }
}
