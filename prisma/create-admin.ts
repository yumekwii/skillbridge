import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import { PrismaClient } from '@prisma/client'

const directUrl = process.env.DATABASE_URL
const name = process.env.ADMIN_NAME?.trim()
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD

if (!directUrl || !name || !email || !password) {
  throw new Error('Set DATABASE_URL, ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD in your local .env before creating the initial administrator.')
}
if (password.length < 12) {
  throw new Error('ADMIN_PASSWORD must contain at least 12 characters.')
}

// Use the direct database URL for this one-time administrative operation.
const prisma = new PrismaClient({ datasources: { db: { url: directUrl } } })

async function main() {
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (existing) {
    throw new Error('An account with ADMIN_EMAIL already exists. No account was changed.')
  }

  const initials = name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
  await prisma.user.create({
    data: {
      id: `usr-${randomBytes(12).toString('hex')}`,
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: 'ADMIN',
      initials,
      isActive: true,
    },
  })

  console.log(`Initial administrator created: ${email}`)
  console.log('Remove ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD from .env after this one-time setup.')
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
}).finally(async () => prisma.$disconnect())
