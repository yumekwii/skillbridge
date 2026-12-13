import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const migrationName = '20261213000000_init'
const migrationDirectory = resolve('prisma/migrations', migrationName)
const prismaCli = resolve('node_modules/prisma/build/index.js')

if (!existsSync(prismaCli)) {
  console.error('Prisma CLI was not found. Run npm.cmd install first.')
  process.exit(1)
}
if (existsSync(migrationDirectory)) {
  console.error(`Migration ${migrationName} already exists. It was not overwritten.`)
  process.exit(1)
}

try {
  const sql = execFileSync(process.execPath, [
    prismaCli,
    'migrate',
    'diff',
    '--from-empty',
    '--to-schema-datamodel',
    'prisma/schema.prisma',
    '--script',
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })

  if (!sql.includes('CREATE TABLE') || !sql.includes('CREATE TYPE')) {
    throw new Error('Prisma returned an unexpected or empty SQL migration.')
  }

  mkdirSync(migrationDirectory, { recursive: true })
  writeFileSync(resolve(migrationDirectory, 'migration.sql'), sql, 'utf8')
  writeFileSync(resolve('prisma/migrations', 'migration_lock.toml'), 'provider = "postgresql"\n', 'utf8')
  console.log(`Created prisma/migrations/${migrationName}/migration.sql`)
  console.log('Review the SQL, then commit the prisma/migrations folder before deploying.')
} catch (error) {
  console.error('Could not generate the initial migration. No database changes were made.')
  process.exitCode = 1
}
