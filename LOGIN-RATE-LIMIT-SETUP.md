# SkillBridge login rate-limit update — account + browser-device protection

## Policy

- **Account limit:** 5 failed sign-in attempts per account in a 15-minute fixed window.
- **Device limit:** 30 failed sign-in attempts per browser profile in a 15-minute fixed window.
- **No IP-based failed-login limit is applied.** Users sharing the same Wi-Fi or public IP do not consume one another's device counter.
- A successful sign-in clears that account's failed-attempt counter. Device failures remain until the device window expires, so repeated attempts across multiple accounts from the same browser profile are still aggregated.
- Only failed credential checks count. Malformed request payloads are rejected before password verification.
- Both limits return the same generic 429 message and a `Retry-After` response header.
- Account identifiers and browser-device tokens are SHA-256 hashed before storage. Raw email addresses and device tokens are not stored in the login counter table.
- Counters live in PostgreSQL, so limits are shared across serverless function instances. Expired rows are opportunistically cleaned up.

## What “device” means in this web application

The device identifier is a random, server-issued, HttpOnly cookie named `skillbridge_device`, retained for one year. It identifies a browser profile on a device, not the physical hardware. It remains stable when the user changes Wi-Fi or network, but it can be reset by clearing site cookies, using a different browser/profile, or using private browsing. This avoids invasive browser fingerprinting.

## Local setup

The account/device counters use the existing `LoginAttemptLimit` Prisma model and the migration `20261217000000_login_attempt_limits`. No additional schema migration is introduced by switching from IP to device. If that migration has not yet been applied to the local database, run it before testing.

```powershell
npx prisma migrate deploy
npx prisma generate
npm test
npm run build
```

## Production deployment

If the `LoginAttemptLimit` migration was already applied as part of the previous account/IP security update, **do not create another migration**. Deploy the new application code through the existing GitHub-to-Vercel workflow. If it was not applied, back up the production database and apply that existing migration using the direct database connection before deploying.

Do not run `db:seed`. No user, question, module, resource, or assessment data is changed by this update.
