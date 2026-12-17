import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateLoginLimits, hashLoginIdentifier, isValidLoginDeviceToken, LOGIN_LIMIT_POLICY } from '../server/login-rate-limit.mjs'

const now = new Date('2026-12-17T02:00:00.000Z')
const expiry = new Date(now.getTime() + 10 * 60 * 1000)

test('login policy has separate account and browser-device thresholds', () => {
  assert.equal(LOGIN_LIMIT_POLICY.accountFailedAttempts, 5)
  assert.equal(LOGIN_LIMIT_POLICY.deviceFailedAttempts, 30)
  assert.equal(LOGIN_LIMIT_POLICY.windowMs, 15 * 60 * 1000)
})

test('five failures lock only the matching account before the device threshold', () => {
  const result = evaluateLoginLimits({ accountCounter: { count: 5, expiresAt: expiry }, deviceCounter: { count: 5, expiresAt: expiry }, now })
  assert.equal(result.blocked, true)
  assert.equal(result.retryAfterSeconds, 600)
  assert.equal(evaluateLoginLimits({ accountCounter: null, deviceCounter: { count: 5, expiresAt: expiry }, now }).blocked, false)
})

test('device threshold aggregates failures across different accounts in one browser profile', () => {
  const result = evaluateLoginLimits({ accountCounter: null, deviceCounter: { count: 30, expiresAt: expiry }, now })
  assert.equal(result.blocked, true)
})

test('different devices do not share a device counter', () => {
  const result = evaluateLoginLimits({ accountCounter: null, deviceCounter: { count: 12, expiresAt: expiry }, now })
  assert.equal(result.blocked, false)
})

test('expired account and device counters no longer block login', () => {
  const expired = new Date(now.getTime() - 1000)
  const result = evaluateLoginLimits({ accountCounter: { count: 99, expiresAt: expired }, deviceCounter: { count: 99, expiresAt: expired }, now })
  assert.equal(result.blocked, false)
  assert.equal(result.retryAfterSeconds, 0)
})

test('retry-after uses the latest active lock expiry when both scopes are blocked', () => {
  const accountExpiry = new Date(now.getTime() + 3 * 60 * 1000)
  const deviceExpiry = new Date(now.getTime() + 7 * 60 * 1000)
  const result = evaluateLoginLimits({
    accountCounter: { count: 5, expiresAt: accountExpiry },
    deviceCounter: { count: 30, expiresAt: deviceExpiry },
    now,
  })
  assert.equal(result.blocked, true)
  assert.equal(result.retryAfterSeconds, 420)
})

test('account hashing is case-insensitive and scope-separated', () => {
  const emailHash = hashLoginIdentifier('account', '  STUDENT@GMAIL.COM  ')
  assert.equal(emailHash, hashLoginIdentifier('account', 'student@gmail.com'))
  assert.notEqual(emailHash, hashLoginIdentifier('device', 'student@gmail.com'))
  assert.equal(emailHash.includes('@'), false)
})

test('device tokens are validated as opaque URL-safe values', () => {
  const token = 'A'.repeat(43)
  assert.equal(isValidLoginDeviceToken(token), true)
  assert.equal(isValidLoginDeviceToken('short'), false)
  assert.equal(isValidLoginDeviceToken('A'.repeat(43) + '!'), false)
  assert.equal(isValidLoginDeviceToken(null), false)
})

test('device hashing preserves case-sensitive token entropy', () => {
  assert.notEqual(hashLoginIdentifier('device', 'AbCdEf1234567890abcdefghijklmnop'), hashLoginIdentifier('device', 'abcdef1234567890abcdefghijklmnop'))
})
