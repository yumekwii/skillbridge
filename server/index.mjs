import 'dotenv/config'
import 'express-async-errors'
import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import rateLimit from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import { Prisma, PrismaClient } from '@prisma/client'
import { createHash, randomBytes } from 'node:crypto'
import { z, ZodError } from 'zod'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildAttemptVisibilityFilter, calculateErrorRate, isAttemptEligible, isNumericalAnswerCorrect, isValidStudentNumber, mergeSort, selectStratifiedQuestions } from './domain.mjs'
import { evaluateLoginLimits, hashLoginIdentifier, isValidLoginDeviceToken, LOGIN_LIMIT_POLICY } from './login-rate-limit.mjs'

const prisma = new PrismaClient({
  datasources: {
    db: { url: process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL },
  },
})
const app = express()
app.set('trust proxy', 1)
const PORT = Number(process.env.PORT || 4000)
const IS_PROD = process.env.NODE_ENV === 'production'
const SESSION_COOKIE = 'skillbridge_session'
const LOGIN_DEVICE_COOKIE = 'skillbridge_device'
const LOGIN_DEVICE_COOKIE_MAX_AGE = 365 * 24 * 60 * 60 * 1000
const SESSION_DAYS = 7
const APP_TIME_ZONE = process.env.APP_TIME_ZONE || 'Asia/Manila'
const applicationDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

app.disable('x-powered-by')
app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }))
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store')
  next()
})

// Reject cross-site browser mutations. Production requests are normally same-origin on Vercel.
// APP_ORIGIN remains available for the local Vite proxy (localhost:5173 -> localhost:4000).
const configuredOrigins = new Set([
  ...(process.env.APP_ORIGIN || '').split(',').map((value) => value.trim()),
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
  process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '',
].filter(Boolean))
app.use((req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && req.headers.origin) {
    let originHost = ''
    try { originHost = new URL(req.headers.origin).host.toLowerCase() } catch {
      return res.status(403).json({ error: 'Request origin is not allowed.' })
    }
    const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase()
    const isSameHost = requestHost !== '' && originHost === requestHost
    const isConfiguredLocalOrigin = configuredOrigins.has(req.headers.origin)
    if (!isSameHost && !isConfiguredLocalOrigin) {
      return res.status(403).json({ error: 'Request origin is not allowed.' })
    }
  }
  next()
})

const hashToken = (token) => createHash('sha256').update(token).digest('hex')
const publicUser = (u) => ({
  id: u.id, name: u.name, email: u.email, role: u.role.toLowerCase(), initials: u.initials,
  studentNumber: u.studentNumber ?? undefined, course: u.course ?? undefined, yearLevel: u.yearLevel ?? undefined,
  ...(typeof u.isActive === 'boolean' ? { isActive: u.isActive } : {}),
})
const roleEnum = { student: 'STUDENT', tutor: 'TUTOR', instructor: 'INSTRUCTOR', admin: 'ADMIN' }
const assessmentEnum = { module: 'MODULE', midterm: 'MIDTERM', final: 'FINAL' }
const questionEnum = { 'multiple-choice': 'MULTIPLE_CHOICE', numerical: 'NUMERICAL' }
const mapQuestion = (q, includeAnswer = false) => ({
  id: q.id, moduleId: q.moduleId, primarySkillId: q.primarySkillId,
  supportingSkillIds: q.supportingSkillIds, type: q.type === 'MULTIPLE_CHOICE' ? 'multiple-choice' : 'numerical',
  prompt: q.prompt, choices: q.choices ?? undefined,
  ...(includeAnswer ? { correctAnswer: q.correctAnswer } : { correctAnswer: '' }),
  ...(q.acceptedAnswer !== null && q.acceptedAnswer !== undefined ? { numericalAcceptance: { acceptedAnswer: q.acceptedAnswer, precision: q.precision ?? 2, tolerance: q.tolerance ?? 0 } } : {}),
  explanation: includeAnswer ? q.explanation : '', difficulty: q.difficulty,
  sourceReference: q.sourceReference, verified: q.verified, active: q.active,
})
const mapBlueprint = (b) => ({
  id: b.id, title: b.title, type: b.type.toLowerCase(), totalItems: b.totalItems,
  moduleCoverage: b.moduleCoverage, skillAllocation: b.skillAllocation,
  instructions: b.instructions, active: b.active,
})
const mapResource = (r) => ({ id: r.id, title: r.title, description: r.description, moduleId: r.moduleId, skillId: r.skillId, type: r.type, publisher: r.publisher, url: r.url, active: r.active })
const mapAttempt = (a) => ({
  id: a.id, studentId: a.studentId, blueprintId: a.blueprintId, assessmentTitle: a.assessmentTitle,
  assessmentType: a.assessmentType.toLowerCase(), questionIds: a.items.map((i) => i.questionId),
  responses: Object.fromEntries(a.items.map((i) => [i.questionId, i.response ? { questionId: i.questionId, value: i.response.value, flagged: i.response.flagged } : { questionId: i.questionId, value: '', flagged: false }])),
  correctCount: a.correctCount, incorrectCount: a.incorrectCount, unansweredCount: a.unansweredCount,
  answeredCount: a.answeredCount, completionRate: a.completionRate,
  status: a.status === 'VALID' ? 'valid' : a.status === 'INCOMPLETE' ? 'incomplete' : 'in_progress',
  submittedAt: a.submittedAt?.toISOString() ?? a.startedAt.toISOString(),
  skillResults: a.skillResults ?? [], overallScore: a.overallScore,
  startedAt: a.startedAt.toISOString(),
})

async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE]
    if (!token || token.length > 200) return res.status(401).json({ error: 'Authentication required.' })
    const session = await prisma.authSession.findUnique({
      where: { tokenHash: hashToken(token) }, include: { user: true },
    })
    if (!session || session.expiresAt <= new Date() || !session.user.isActive) {
      if (session) await prisma.authSession.delete({ where: { id: session.id } }).catch(() => {})
      res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: IS_PROD, path: '/' })
      return res.status(401).json({ error: 'Session expired. Please sign in again.' })
    }
    req.user = session.user
    req.sessionId = session.id
    next()
  } catch (error) { next(error) }
}

const requireRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'You do not have permission to access this resource.' })
  next()
}
const auth = [requireAuth]
const admin = [requireAuth, requireRoles('ADMIN')]
const staff = [requireAuth, requireRoles('ADMIN', 'INSTRUCTOR')]
const tutoringStaff = [requireAuth, requireRoles('ADMIN', 'TUTOR')]

const registerLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many registration attempts. Please try again later.' } })
const allowedStudentCourses = ['BSEntrep', 'BSIT', 'BSCS', 'BSHM', 'BSTM', 'BSOA', 'BECEd', 'BTLEd-ICT']
const gmailSchema = z.string().trim().email().max(254).refine((value) => value.toLowerCase().endsWith('@gmail.com'), 'Use a Gmail address ending in @gmail.com.')
const studentNumberSchema = z.string().trim().transform((value) => value.toUpperCase()).refine(isValidStudentNumber, 'Use the student ID format PDM-YYYY-NNNN.')
// Merge Sort and assessment calculations are shared with the automated domain tests.
app.get('/api/health', async (_req, res) => {
  try { await prisma.$queryRaw`SELECT 1`; res.json({ status: 'ok', database: 'connected' }) }
  catch { res.status(503).json({ status: 'error', database: 'unavailable' }) }
})

// Public student registration. Email is collected as an account identifier; ownership is not verified.
app.post('/api/auth/register', registerLimiter, async (req, res) => {
  const parsed = z.object({
    name: z.string().trim().min(2).max(100),
    email: gmailSchema,
    studentNumber: studentNumberSchema,
    course: z.enum(allowedStudentCourses),
    password: z.string().min(8).max(128),
  }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Check your name, Gmail address, selected course, and password. Passwords must be at least 8 characters.' })

  const name = parsed.data.name.trim()
  const email = parsed.data.email.toLowerCase()
  const course = parsed.data.course
  const studentNumber = parsed.data.studentNumber
  const duplicateEmail = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (duplicateEmail) return res.status(409).json({ error: 'An account with this email address already exists. Please sign in instead.' })
  const duplicateStudentNumber = await prisma.user.findUnique({ where: { studentNumber }, select: { id: true } })
  if (duplicateStudentNumber) return res.status(409).json({ error: 'This student ID is already registered. Check the number or contact the administrator.' })

  const user = await prisma.user.create({
    data: {
      id: `usr-${randomBytes(12).toString('hex')}`,
      name,
      email,
      studentNumber,
      role: 'STUDENT',
      initials: name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase(),
      course,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
    },
  })
  res.status(201).json({ message: 'Your SkillBridge student account has been created. Signing you in now.', user: publicUser(user) })
})

// Failed login counters are stored in PostgreSQL so they are shared across Vercel instances.
// Only SHA-256 hashes of account identifiers and browser-device tokens are persisted.
// The HttpOnly device cookie is a stable browser-profile identifier, not a hardware fingerprint.
let lastLoginLimitCleanupAt = 0
const DUMMY_LOGIN_PASSWORD_HASH = bcrypt.hash('skillbridge-unknown-account-check', 12)
const LOGIN_LIMIT_MESSAGE = 'Too many sign-in attempts. For your security, please wait a few minutes before trying again.'

function getOrCreateLoginDeviceToken(req, res) {
  const existingToken = req.cookies?.[LOGIN_DEVICE_COOKIE]
  if (isValidLoginDeviceToken(existingToken)) return existingToken

  const token = randomBytes(32).toString('base64url')
  res.cookie(LOGIN_DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: 'lax',
    path: '/',
    maxAge: LOGIN_DEVICE_COOKIE_MAX_AGE,
  })
  return token
}

async function readLoginFailureCounter(scope, keyHash, now) {
  const rows = await prisma.$queryRaw`
    SELECT "count", "expiresAt"
    FROM "LoginAttemptLimit"
    WHERE "scope" = ${scope} AND "keyHash" = ${keyHash} AND "expiresAt" > ${now}
    LIMIT 1
  `
  return rows[0] ?? null
}

async function recordLoginFailure(scope, keyHash, now) {
  const expiresAt = new Date(now.getTime() + LOGIN_LIMIT_POLICY.windowMs)
  const rows = await prisma.$queryRaw`
    INSERT INTO "LoginAttemptLimit"
      ("scope", "keyHash", "count", "windowStartedAt", "expiresAt")
    VALUES (${scope}, ${keyHash}, 1, ${now}, ${expiresAt})
    ON CONFLICT ("scope", "keyHash") DO UPDATE SET
      "count" = CASE
        WHEN "LoginAttemptLimit"."expiresAt" <= ${now} THEN 1
        ELSE "LoginAttemptLimit"."count" + 1
      END,
      "windowStartedAt" = CASE
        WHEN "LoginAttemptLimit"."expiresAt" <= ${now} THEN ${now}
        ELSE "LoginAttemptLimit"."windowStartedAt"
      END,
      "expiresAt" = CASE
        WHEN "LoginAttemptLimit"."expiresAt" <= ${now} THEN ${expiresAt}
        ELSE "LoginAttemptLimit"."expiresAt"
      END
    RETURNING "count", "expiresAt"
  `
  return rows[0]
}

async function clearLoginFailureCounter(scope, keyHash) {
  await prisma.$executeRaw`
    DELETE FROM "LoginAttemptLimit" WHERE "scope" = ${scope} AND "keyHash" = ${keyHash}
  `
}

async function cleanupExpiredLoginCounters(now) {
  const currentTime = now.getTime()
  if (currentTime - lastLoginLimitCleanupAt < 5 * 60 * 1000) return
  lastLoginLimitCleanupAt = currentTime
  await prisma.loginAttemptLimit.deleteMany({ where: { expiresAt: { lt: now } } }).catch(() => {})
}

function sendLoginRateLimitResponse(res, limitState) {
  res.setHeader('Retry-After', String(limitState.retryAfterSeconds))
  return res.status(429).json({ error: LOGIN_LIMIT_MESSAGE })
}

// Authentication: opaque random session tokens are stored only as SHA-256 hashes in PostgreSQL.
app.post('/api/auth/login', async (req, res) => {
  const parsed = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(200) }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Enter a valid email address and password.' })

  const email = parsed.data.email.trim().toLowerCase()
  const now = new Date()
  const accountKeyHash = hashLoginIdentifier('account', email)
  const deviceToken = getOrCreateLoginDeviceToken(req, res)
  const deviceKeyHash = hashLoginIdentifier('device', deviceToken)

  await cleanupExpiredLoginCounters(now)
  const [accountCounter, deviceCounter] = await Promise.all([
    readLoginFailureCounter('account', accountKeyHash, now),
    readLoginFailureCounter('device', deviceKeyHash, now),
  ])
  const currentLimit = evaluateLoginLimits({ accountCounter, deviceCounter, now })
  if (currentLimit.blocked) return sendLoginRateLimitResponse(res, currentLimit)

  const user = await prisma.user.findUnique({ where: { email } })
  const passwordHash = user?.passwordHash ?? await DUMMY_LOGIN_PASSWORD_HASH
  const passwordMatches = await bcrypt.compare(parsed.data.password, passwordHash)
  if (!user || !user.isActive || !passwordMatches) {
    await Promise.all([
      recordLoginFailure('account', accountKeyHash, now),
      recordLoginFailure('device', deviceKeyHash, now),
    ])
    return res.status(401).json({ error: 'The email address or password is incorrect.' })
  }

  // A successful sign-in clears only this account's failures. Device failures remain
  // aggregated across accounts in this browser profile until the device window expires.
  await clearLoginFailureCounter('account', accountKeyHash)
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000)
  await prisma.authSession.create({ data: { tokenHash: hashToken(token), userId: user.id, expiresAt } })
  res.cookie(SESSION_COOKIE, token, { httpOnly: true, secure: IS_PROD, sameSite: 'lax', path: '/', expires: expiresAt })
  res.json({ user: publicUser(user) })
})
app.get('/api/auth/me', ...auth, (req, res) => res.json({ user: publicUser(req.user) }))
app.post('/api/auth/logout', ...auth, async (req, res) => {
  await prisma.authSession.delete({ where: { id: req.sessionId } }).catch(() => {})
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: IS_PROD, sameSite: 'lax', path: '/' })
  res.status(204).end()
})
app.patch('/api/student/student-number', ...auth, requireRoles('STUDENT'), async (req, res) => {
  const parsed = z.object({ studentNumber: studentNumberSchema }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Enter a Student ID in the format PDM-YYYY-NNNN.' })
  if (req.user.studentNumber) return res.status(409).json({ error: 'Your Student ID is already saved. Contact an administrator if it needs correction.' })
  const duplicate = await prisma.user.findUnique({ where: { studentNumber: parsed.data.studentNumber }, select: { id: true } })
  if (duplicate) return res.status(409).json({ error: 'This Student ID is already registered to another account.' })
  const updated = await prisma.user.update({ where: { id: req.user.id }, data: { studentNumber: parsed.data.studentNumber } })
  res.json({ user: publicUser(updated) })
})

app.post('/api/auth/change-password', ...auth, async (req, res) => {
  const parsed = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(128) }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'New password must be at least 8 characters.' })
  const valid = await bcrypt.compare(parsed.data.currentPassword, req.user.passwordHash)
  if (!valid) return res.status(400).json({ error: 'Current password is incorrect.' })
  await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash: await bcrypt.hash(parsed.data.newPassword, 12) } })
  await prisma.authSession.deleteMany({ where: { userId: req.user.id, id: { not: req.sessionId } } })
  res.json({ message: 'Password updated.' })
})

// Bootstrap endpoint returns role-filtered data. Answer keys are never sent to student accounts.
app.get('/api/bootstrap', ...auth, async (req, res) => {
  const [modules, blueprints, resources, questions, attempts, users, tutoringSessions, assignments] = await Promise.all([
    prisma.mmwModule.findMany({ include: { skills: { orderBy: { order: 'asc' } }, lessons: true }, orderBy: { number: 'asc' } }),
    prisma.assessmentBlueprint.findMany({ orderBy: { title: 'asc' } }),
    prisma.learningResource.findMany({ where: req.user.role === 'ADMIN' ? {} : { active: true }, orderBy: { title: 'asc' } }),
    req.user.role === 'ADMIN'
      ? prisma.question.findMany({ orderBy: [{ moduleId: 'asc' }, { id: 'asc' }] })
      : Promise.resolve([]),
    prisma.assessmentAttempt.findMany({
      where: req.user.role === 'ADMIN' ? {} : req.user.role === 'INSTRUCTOR'
        ? { student: { studentInstructorAssignments: { some: { instructorId: req.user.id } } } }
        : req.user.role === 'TUTOR' ? { student: { studentAssignments: { some: { tutorId: req.user.id } } } } : { studentId: req.user.id },
      include: { items: { include: { response: true }, orderBy: { position: 'asc' } } }, orderBy: { startedAt: 'desc' }, take: 500,
    }),
    req.user.role === 'ADMIN' ? prisma.user.findMany({ orderBy: { name: 'asc' } }) : req.user.role === 'INSTRUCTOR' ? prisma.user.findMany({ where: { role: 'STUDENT', isActive: true, studentInstructorAssignments: { some: { instructorId: req.user.id } } }, orderBy: { name: 'asc' } }) : Promise.resolve([]),
    req.user.role === 'STUDENT' ? prisma.tutoringSession.findMany({ where: { studentId: req.user.id }, include: { tutor: true }, orderBy: { date: 'asc' } })
      : req.user.role === 'TUTOR' ? prisma.tutoringSession.findMany({ where: { tutorId: req.user.id }, include: { student: true }, orderBy: { date: 'asc' } })
      : req.user.role === 'ADMIN' ? prisma.tutoringSession.findMany({ include: { student: true, tutor: true }, orderBy: { date: 'asc' } }) : Promise.resolve([]),
    ['STUDENT', 'TUTOR', 'ADMIN'].includes(req.user.role) ? prisma.tutorAssignment.findMany({ where: req.user.role === 'STUDENT' ? { studentId: req.user.id } : req.user.role === 'TUTOR' ? { tutorId: req.user.id } : {}, include: { student: true, tutor: true } }) : Promise.resolve([]),
  ])
  const safeSessions = tutoringSessions.map((s) => ({ id: s.id, studentId: s.studentId, tutorId: s.tutorId, title: s.title, date: s.date.toISOString().slice(0, 10), time: s.time, mode: s.mode === 'ONLINE' ? 'Online' : 'In person', status: s.status[0] + s.status.slice(1).toLowerCase(), notes: s.notes ?? undefined, student: s.student ? publicUser(s.student) : undefined, tutor: s.tutor ? publicUser(s.tutor) : undefined }))
  res.json({
    modules: modules.map((m) => ({ id: m.id, number: m.number, title: m.title, description: m.description, color: m.color, skills: m.skills, lessons: m.lessons })),
    blueprints: blueprints.map(mapBlueprint),
    resources: resources.map(mapResource),
    questions: questions.map((q) => mapQuestion(q, req.user.role === 'ADMIN')),
    attempts: attempts.filter((a) => a.status !== 'IN_PROGRESS').map(mapAttempt),
    users: users.map(publicUser),
    tutoringSessions: safeSessions,
    tutorAssignments: assignments.map((a) => ({ id: a.id, tutorId: a.tutorId, studentId: a.studentId, tutor: publicUser(a.tutor), student: publicUser(a.student) })),
  })
})

app.get('/api/modules', ...auth, async (_req, res) => {
  const rows = await prisma.mmwModule.findMany({ include: { skills: { orderBy: { order: 'asc' } }, lessons: true }, orderBy: { number: 'asc' } })
  res.json({ modules: rows })
})
app.get('/api/blueprints', ...auth, async (_req, res) => res.json({ blueprints: (await prisma.assessmentBlueprint.findMany()).map(mapBlueprint) }))
app.get('/api/resources', ...auth, async (req, res) => {
  const rows = await prisma.learningResource.findMany({ where: req.user.role === 'ADMIN' ? {} : { active: true }, orderBy: { title: 'asc' } })
  res.json({ resources: rows.map(mapResource) })
})

// Assessment selection and scoring are server-side. Students never receive answer keys.
app.post('/api/attempts/start', ...auth, requireRoles('STUDENT'), async (req, res) => {
  const parsed = z.object({ blueprintId: z.string().min(1) }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Select a valid assessment.' })
  const blueprint = await prisma.assessmentBlueprint.findUnique({ where: { id: parsed.data.blueprintId } })
  if (!blueprint || !blueprint.active) return res.status(404).json({ error: 'This assessment is not available.' })
  if ((blueprint.type === 'MODULE' && blueprint.totalItems !== 20) || (['MIDTERM', 'FINAL'].includes(blueprint.type) && blueprint.totalItems !== 100)) return res.status(409).json({ error: 'Module assessments must contain 20 items; Midterm and Final examinations must contain 100 items.' })
  const allocation = blueprint.skillAllocation && typeof blueprint.skillAllocation === 'object' && !Array.isArray(blueprint.skillAllocation) ? blueprint.skillAllocation : {}
  const allocationEntries = Object.entries(allocation)
  if (!allocationEntries.length || allocationEntries.some(([, count]) => !Number.isInteger(count) || count < 0)) {
    return res.status(409).json({ error: 'The assessment blueprint contains invalid skill question counts.' })
  }
  const requestedTotal = allocationEntries.reduce((sum, [, count]) => sum + count, 0)
  if (requestedTotal !== blueprint.totalItems) return res.status(409).json({ error: 'The assessment blueprint allocation does not equal the configured item count.' })
  if (blueprint.type === 'MODULE' && blueprint.moduleCoverage.length !== 1) return res.status(409).json({ error: 'A module assessment must cover exactly one module.' })
  const prior = await prisma.assessmentAttempt.findMany({ where: { studentId: req.user.id, blueprintId: blueprint.id }, include: { items: true }, orderBy: { startedAt: 'desc' }, take: 5 })
  const recentlyUsed = new Set(prior.flatMap((attempt) => attempt.items.map((item) => item.questionId)))
  const eligible = await prisma.question.findMany({ where: { active: true, verified: true, primarySkillId: { in: Object.keys(allocation) }, moduleId: { in: blueprint.moduleCoverage } } })
  const skillsInBlueprint = await prisma.skill.findMany({ where: { id: { in: Object.keys(allocation) } } })
  if (skillsInBlueprint.length !== allocationEntries.length || skillsInBlueprint.some((skill) => !blueprint.moduleCoverage.includes(skill.moduleId))) return res.status(409).json({ error: 'Blueprint contains a missing skill or a skill outside its configured module coverage.' })
  const selection = selectStratifiedQuestions(eligible, allocation, recentlyUsed)
  if (selection.shortage) return res.status(409).json({ error: selection.shortage })
  const selected = selection.selected
  const created = await prisma.assessmentAttempt.create({
    data: {
      studentId: req.user.id, blueprintId: blueprint.id, assessmentTitle: blueprint.title,
      assessmentType: blueprint.type, questionCount: blueprint.totalItems,
      items: { create: selected.map((q, position) => ({
        questionId: q.id, position, moduleId: q.moduleId, primarySkillId: q.primarySkillId,
        promptSnapshot: q.prompt, choicesSnapshot: q.choices ?? undefined, type: q.type,
        correctAnswer: q.correctAnswer, acceptedAnswer: q.acceptedAnswer, precision: q.precision,
        tolerance: q.tolerance, explanation: q.explanation,
      })) },
    }, include: { items: { orderBy: { position: 'asc' } } },
  })
  res.status(201).json({ attempt: {
    id: created.id, blueprintId: created.blueprintId, studentId: created.studentId,
    assessmentTitle: created.assessmentTitle,
    questionIds: created.items.map((i) => i.questionId),
    questions: created.items.map((i) => ({ id: i.questionId, moduleId: i.moduleId, primarySkillId: i.primarySkillId, type: i.type === 'MULTIPLE_CHOICE' ? 'multiple-choice' : 'numerical', prompt: i.promptSnapshot, choices: i.choicesSnapshot ?? undefined })),
    responses: {}, createdAt: created.startedAt.toISOString(),
  } })
})

app.get('/api/attempts', ...auth, async (req, res) => {
  const where = buildAttemptVisibilityFilter(req.user.role, req.user.id)
  const rows = await prisma.assessmentAttempt.findMany({ where, include: { items: { include: { response: true }, orderBy: { position: 'asc' } } }, orderBy: { startedAt: 'desc' }, take: 500 })
  res.json({ attempts: rows.map(mapAttempt) })
})
app.get('/api/attempts/:id', ...auth, async (req, res) => {
  const row = await prisma.assessmentAttempt.findUnique({ where: { id: req.params.id }, include: { items: { include: { response: true }, orderBy: { position: 'asc' } } } })
  if (!row) return res.status(404).json({ error: 'Assessment attempt not found.' })
  if (req.user.role === 'STUDENT' && row.studentId !== req.user.id) return res.status(403).json({ error: 'Not authorized.' })
  if (row.status === 'IN_PROGRESS' && !(req.user.role === 'STUDENT' && row.studentId === req.user.id)) return res.status(403).json({ error: 'In-progress attempts are private to their student owner.' })
  if (req.user.role === 'TUTOR') {
    const assignment = await prisma.tutorAssignment.findUnique({ where: { tutorId_studentId: { tutorId: req.user.id, studentId: row.studentId } } })
    if (!assignment) return res.status(403).json({ error: 'This student is not assigned to your tutor account.' })
  }
  if (req.user.role === 'INSTRUCTOR') {
    const assignment = await prisma.instructorLearnerAssignment.findUnique({ where: { instructorId_studentId: { instructorId: req.user.id, studentId: row.studentId } } })
    if (!assignment) return res.status(403).json({ error: 'This student is not in your instructor roster.' })
  }
  if (!['STUDENT', 'TUTOR', 'INSTRUCTOR', 'ADMIN'].includes(req.user.role)) return res.status(403).json({ error: 'Not authorized.' })
  res.json({ attempt: {
    ...mapAttempt(row), questions: row.items.map((i) => ({ id: i.questionId, moduleId: i.moduleId, primarySkillId: i.primarySkillId, type: i.type === 'MULTIPLE_CHOICE' ? 'multiple-choice' : 'numerical', prompt: i.promptSnapshot, choices: i.choicesSnapshot ?? undefined })),
  } })
})
app.put('/api/attempts/:id/responses', ...auth, requireRoles('STUDENT'), async (req, res) => {
  const parsed = z.object({
    responses: z.array(z.object({
      questionId: z.string(),
      value: z.string().max(500),
      flagged: z.boolean(),
    })).max(100),
  }).safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid assessment responses.' })
  }

  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { id: req.params.id },
    include: { items: true },
  })

  if (!attempt || attempt.studentId !== req.user.id) {
    return res.status(404).json({ error: 'Assessment attempt not found.' })
  }

  if (attempt.status !== 'IN_PROGRESS') {
    return res.status(409).json({ error: 'This assessment has already been submitted.' })
  }

  const byId = new Map(attempt.items.map((item) => [item.questionId, item]))
  const responseIds = parsed.data.responses.map((response) => response.questionId)

  if (responseIds.some((id) => !byId.has(id))) {
    return res.status(400).json({ error: 'A response references a question outside this attempt.' })
  }

  if (new Set(responseIds).size !== responseIds.length) {
    return res.status(400).json({ error: 'A question may appear only once in a response batch.' })
  }

  const rows = parsed.data.responses.map((response) => {
    const item = byId.get(response.questionId)

    return Prisma.sql`(
      ${`resp-${randomBytes(12).toString('hex')}`},
      ${item.id},
      ${response.value},
      ${response.flagged},
      false,
      ${response.value.trim() ? 'PENDING' : 'UNANSWERED'},
      NOW()
    )`
  })

  if (rows.length > 0) {
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO "AttemptResponse"
        ("id", "attemptQuestionId", "value", "flagged", "isCorrect", "state", "updatedAt")
      VALUES ${Prisma.join(rows)}
      ON CONFLICT ("attemptQuestionId")
      DO UPDATE SET
        "value" = EXCLUDED."value",
        "flagged" = EXCLUDED."flagged",
        "isCorrect" = false,
        "state" = EXCLUDED."state",
        "updatedAt" = NOW()
    `)
  }

  res.json({ saved: parsed.data.responses.length })
})
app.post('/api/attempts/:id/submit', ...auth, requireRoles('STUDENT'), async (req, res) => {
  const result = await prisma.$transaction(async (tx) => {
    const attempt = await tx.assessmentAttempt.findUnique({
      where: { id: req.params.id },
      include: {
        items: { include: { response: true } },
        blueprint: true,
      },
    })

    if (!attempt || attempt.studentId !== req.user.id) {
      throw Object.assign(new Error('Assessment attempt not found.'), { status: 404 })
    }

    if (attempt.status !== 'IN_PROGRESS') {
      throw Object.assign(new Error('Assessment already submitted.'), { status: 409 })
    }

    const counts = new Map()
    const responseRows = []

    let correctCount = 0
    let incorrectCount = 0
    let unansweredCount = 0

    for (const item of attempt.items) {
      const response = item.response
      const value = response?.value?.trim() ?? ''

      const countsForSkill = counts.get(item.primarySkillId) ?? {
        correct: 0,
        incorrect: 0,
        unanswered: 0,
      }

      let correct = false
      let state = 'UNANSWERED'

      if (!value) {
        unansweredCount++
        countsForSkill.unanswered++
      } else {
        if (item.type === 'MULTIPLE_CHOICE') {
          correct = Number(value) === Number(item.correctAnswer)
        } else {
          correct = isNumericalAnswerCorrect(
            value,
            item.acceptedAnswer ?? Number(item.correctAnswer),
            item.precision,
            item.tolerance ?? 0,
          )
        }

        if (correct) {
          correctCount++
          countsForSkill.correct++
          state = 'CORRECT'
        } else {
          incorrectCount++
          countsForSkill.incorrect++
          state = 'INCORRECT'
        }
      }

      counts.set(item.primarySkillId, countsForSkill)

      responseRows.push(Prisma.sql`(
        ${response?.id ?? `resp-${randomBytes(12).toString('hex')}`},
        ${item.id},
        ${response?.value ?? ''},
        ${response?.flagged ?? false},
        ${correct},
        ${state},
        NOW()
      )`)
    }

    // Persist all response results using one database statement.
    if (responseRows.length > 0) {
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "AttemptResponse"
          ("id", "attemptQuestionId", "value", "flagged", "isCorrect", "state", "updatedAt")
        VALUES ${Prisma.join(responseRows)}
        ON CONFLICT ("attemptQuestionId")
        DO UPDATE SET
          "isCorrect" = EXCLUDED."isCorrect",
          "state" = EXCLUDED."state",
          "updatedAt" = NOW()
      `)
    }

    const answeredCount = correctCount + incorrectCount
    const completionRate = attempt.questionCount
      ? answeredCount / attempt.questionCount * 100
      : 0

    const valid = isAttemptEligible(answeredCount, attempt.questionCount)

    const skillIds = [...new Set([
      ...attempt.items.map((item) => item.primarySkillId),
      ...Object.keys(attempt.blueprint.skillAllocation ?? {}),
    ])]

    const skills = await tx.skill.findMany({
      where: { id: { in: skillIds } },
      include: { module: true },
    })

    const curriculumOrder = (id) => {
      const skill = skills.find((item) => item.id === id)
      return skill ? skill.module.number * 100 + skill.order : 999999
    }

    let skillResults = skills.map((skill) => {
      const countsForSkill = counts.get(skill.id) ?? {
        correct: 0,
        incorrect: 0,
        unanswered: 0,
      }

      const answered = countsForSkill.correct + countsForSkill.incorrect

      return {
        skillId: skill.id,
        moduleId: skill.moduleId,
        skillName: skill.name,
        curriculumOrder: curriculumOrder(skill.id),
        correct: countsForSkill.correct,
        incorrect: countsForSkill.incorrect,
        unanswered: countsForSkill.unanswered,
        answered,
        errorRate: calculateErrorRate(countsForSkill.incorrect, answered),
        rank: null,
      }
    }).sort((a, b) => curriculumOrder(a.skillId) - curriculumOrder(b.skillId))

    if (valid) {
      const ranked = mergeSort(
        skillResults.filter((item) => item.errorRate !== null),
        (a, b) =>
          (b.errorRate - a.errorRate) ||
          curriculumOrder(a.skillId) - curriculumOrder(b.skillId),
      )

      let rank = 0
      let previous = null

      ranked.forEach((item, index) => {
        if (previous === null || item.errorRate !== previous) {
          rank = index + 1
        }

        item.rank = rank
        previous = item.errorRate
      })

      const byId = new Map(ranked.map((item) => [item.skillId, item]))

      skillResults = skillResults.map(
        (item) => byId.get(item.skillId) ?? item,
      )
    }

    return tx.assessmentAttempt.update({
      where: { id: attempt.id },
      data: {
        status: valid ? 'VALID' : 'INCOMPLETE',
        correctCount,
        incorrectCount,
        unansweredCount,
        answeredCount,
        completionRate,
        overallScore: attempt.questionCount
          ? correctCount / attempt.questionCount * 100
          : 0,
        submittedAt: new Date(),
        skillResults,
      },
      include: {
        items: {
          include: { response: true },
          orderBy: { position: 'asc' },
        },
      },
    })
  }, {
    maxWait: 10000,
    timeout: 15000,
  })

  res.json({ attempt: mapAttempt(result) })
})
app.get('/api/lesson-progress', ...auth, async (req, res) => {
  const rows = await prisma.lessonProgress.findMany({ where: { userId: req.user.id } })
  res.json({ completedLessonIds: rows.map((row) => row.lessonId) })
})
app.put('/api/lesson-progress/:lessonId', ...auth, requireRoles('STUDENT'), async (req, res) => {
  const completed = z.object({ completed: z.boolean() }).safeParse(req.body)
  if (!completed.success) return res.status(400).json({ error: 'Invalid progress state.' })
  if (completed.data.completed) await prisma.lessonProgress.upsert({ where: { userId_lessonId: { userId: req.user.id, lessonId: req.params.lessonId } }, create: { userId: req.user.id, lessonId: req.params.lessonId }, update: { completedAt: new Date() } })
  else await prisma.lessonProgress.deleteMany({ where: { userId: req.user.id, lessonId: req.params.lessonId } })
  res.status(204).end()
})

// Researcher / administrator content management APIs.
app.get('/api/admin/users', ...admin, async (_req, res) => {
  const users = await prisma.user.findMany({ orderBy: { createdAt: 'desc' } })
  res.json({ users: users.map((u) => ({ ...publicUser(u), isActive: u.isActive, createdAt: u.createdAt })) })
})
app.post('/api/admin/users', ...admin, async (req, res) => {
  const parsed = z.object({ name: z.string().min(2).max(120), email: z.string().email(), role: z.enum(['student', 'tutor', 'instructor', 'admin']), studentNumber: z.string().optional(), password: z.string().min(8).max(128), course: z.string().max(120).optional(), yearLevel: z.string().max(80).optional() }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Provide a valid name, email, role, and password of at least 8 characters.' })
  const data = parsed.data
  const email = data.email.toLowerCase().trim()
  const studentNumber = data.role === 'student' ? String(data.studentNumber ?? '').trim().toUpperCase() : undefined
  if (data.role === 'student' && !isValidStudentNumber(studentNumber ?? '')) return res.status(400).json({ error: 'Student accounts require an ID in the format PDM-YYYY-NNNN.' })
  if (await prisma.user.findUnique({ where: { email } })) return res.status(409).json({ error: 'An account with that email already exists.' })
  if (studentNumber && await prisma.user.findUnique({ where: { studentNumber } })) return res.status(409).json({ error: 'That student ID is already registered.' })
  const user = await prisma.user.create({ data: { id: `usr-${randomBytes(12).toString('hex')}`, name: data.name.trim(), email, studentNumber, role: roleEnum[data.role], initials: data.name.split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase(), course: data.course, yearLevel: data.yearLevel, passwordHash: await bcrypt.hash(data.password, 12) } })
  res.status(201).json({ user: { ...publicUser(user), isActive: true } })
})
app.put('/api/admin/users/:id', ...admin, async (req, res) => {
  const parsed = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    studentNumber: z.string().trim().max(40).nullable().optional(),
    course: z.string().trim().max(120).nullable().optional(),
    yearLevel: z.string().trim().max(80).nullable().optional(),
  }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Provide a valid name, email, and student information.' })

  const existing = await prisma.user.findUnique({ where: { id: req.params.id } })
  if (!existing) return res.status(404).json({ error: 'The selected account could not be found.' })

  const data = parsed.data
  const email = data.email.toLowerCase()
  const studentNumber = data.studentNumber?.trim().toUpperCase() || null
  const course = data.course?.trim() || null
  const yearLevel = data.yearLevel?.trim() || null

  if (existing.role === 'STUDENT' && studentNumber && !isValidStudentNumber(studentNumber)) {
    return res.status(400).json({ error: 'Student IDs must use the format PDM-YYYY-NNNN.' })
  }
  const emailOwner = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (emailOwner && emailOwner.id !== existing.id) return res.status(409).json({ error: 'That email address is already registered to another account.' })
  if (studentNumber) {
    const studentOwner = await prisma.user.findUnique({ where: { studentNumber }, select: { id: true } })
    if (studentOwner && studentOwner.id !== existing.id) return res.status(409).json({ error: 'That student ID is already registered to another account.' })
  }

  const updated = await prisma.user.update({
    where: { id: existing.id },
    data: {
      name: data.name,
      email,
      studentNumber: existing.role === 'STUDENT' ? studentNumber : null,
      course,
      yearLevel,
      initials: data.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase(),
    },
  })
  res.json({ user: { ...publicUser(updated), isActive: updated.isActive } })
})
app.patch('/api/admin/users/:id/status', ...admin, async (req, res) => {
  const parsed = z.object({ isActive: z.boolean() }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid account status.' })
  if (req.params.id === req.user.id && !parsed.data.isActive) return res.status(400).json({ error: 'You cannot deactivate your own account.' })
  const user = await prisma.user.update({ where: { id: req.params.id }, data: { isActive: parsed.data.isActive } })
  if (!user.isActive) await prisma.authSession.deleteMany({ where: { userId: user.id } })
  res.json({ user: { ...publicUser(user), isActive: user.isActive } })
})
app.put('/api/admin/modules', ...admin, async (req, res) => {
  const parsed = z.array(z.object({
    id: z.string().min(1).max(80),
    number: z.number().int().min(1).max(10),
    title: z.string().min(3).max(180),
    description: z.string().max(2000),
    color: z.string().max(40),
    lessons: z.array(z.object({
      id: z.string().min(1).max(100),
      title: z.string().trim().min(2).max(180),
      duration: z.string().trim().min(1).max(40),
      summary: z.string().max(2000),
    })).max(40).optional().default([]),
  })).max(10).safeParse(req.body.modules)
  if (!parsed.success) return res.status(400).json({ error: 'Module data is invalid.', details: parsed.error.flatten() })
  await prisma.$transaction(async (tx) => {
    for (const item of parsed.data) {
      await tx.mmwModule.upsert({ where: { id: item.id }, create: { id: item.id, number: item.number, title: item.title, description: item.description, color: item.color }, update: { number: item.number, title: item.title, description: item.description, color: item.color } })
      for (const lesson of item.lessons) {
        await tx.lesson.upsert({
          where: { id: lesson.id },
          create: { ...lesson, moduleId: item.id },
          update: { ...lesson, moduleId: item.id },
        })
      }
    }
  })
  res.json({ saved: parsed.data.length })
})
app.put('/api/admin/skills', ...admin, async (req, res) => {
  const parsed = z.array(z.object({ id: z.string().min(1).max(100), moduleId: z.string(), name: z.string().min(2).max(180), description: z.string().max(2000), order: z.number().int().min(1).max(50) })).max(100).safeParse(req.body.skills)
  if (!parsed.success) return res.status(400).json({ error: 'Skill data is invalid.', details: parsed.error.flatten() })
  const moduleIds = [...new Set(parsed.data.map((item) => item.moduleId))]
  const existingModules = await prisma.mmwModule.findMany({ where: { id: { in: moduleIds } }, select: { id: true } })
  if (existingModules.length !== moduleIds.length) return res.status(400).json({ error: 'One or more skills reference an unknown module.' })
  await prisma.$transaction(async (tx) => {
    for (const item of parsed.data) await tx.skill.upsert({ where: { id: item.id }, create: item, update: item })
  })
  res.json({ saved: parsed.data.length })
})
app.get('/api/admin/questions', ...admin, async (_req, res) => res.json({ questions: (await prisma.question.findMany({ orderBy: { id: 'asc' } })).map((q) => mapQuestion(q, true)) }))
app.put('/api/admin/questions', ...admin, async (req, res) => {
  const schema = z.array(z.object({ id: z.string(), moduleId: z.string(), primarySkillId: z.string(), supportingSkillIds: z.array(z.string()).default([]), type: z.enum(['multiple-choice', 'numerical']), prompt: z.string().min(5).max(4000), choices: z.array(z.string()).optional(), correctAnswer: z.union([z.string(), z.number()]), numericalAcceptance: z.object({ acceptedAnswer: z.number(), precision: z.number().int().min(0).max(12), tolerance: z.number().min(0) }).optional(), explanation: z.string().max(4000), difficulty: z.string(), sourceReference: z.string(), verified: z.boolean(), active: z.boolean().optional() })).max(5000)
  const parsed = schema.safeParse(req.body.questions)
  if (!parsed.success) return res.status(400).json({ error: 'Question bank validation failed.', details: parsed.error.flatten() })
  const skillIds = [...new Set(parsed.data.map((q) => q.primarySkillId))]
  const skills = await prisma.skill.findMany({ where: { id: { in: skillIds } } })
  const skillById = new Map(skills.map((skill) => [skill.id, skill]))
  if (parsed.data.some((q) => !skillById.has(q.primarySkillId) || skillById.get(q.primarySkillId).moduleId !== q.moduleId)) return res.status(400).json({ error: 'Every question must reference a primary skill belonging to its selected module.' })
  const supportIds = [...new Set(parsed.data.flatMap((q) => q.supportingSkillIds))]
  const supportSkills = await prisma.skill.findMany({ where: { id: { in: supportIds } }, select: { id: true } })
  const existingSupportIds = new Set(supportSkills.map((skill) => skill.id))
  if (parsed.data.some((q) => q.supportingSkillIds.some((id) => !existingSupportIds.has(id) || id === q.primarySkillId))) return res.status(400).json({ error: 'Supporting skill tags must reference existing skills and must not repeat the primary skill.' })
  if (parsed.data.some((q) => q.type === 'multiple-choice' && (!q.choices || q.choices.length < 2 || q.choices.some((choice) => !choice.trim()) || !Number.isInteger(Number(q.correctAnswer)) || Number(q.correctAnswer) < 0 || Number(q.correctAnswer) >= q.choices.length))) return res.status(400).json({ error: 'Multiple-choice questions require at least two non-empty choices and a valid zero-based correct answer index.' })
  if (parsed.data.some((q) => q.type === 'numerical' && (typeof q.correctAnswer !== 'number' && (typeof q.correctAnswer !== 'string' || !q.correctAnswer.trim()) || !Number.isFinite(Number(q.correctAnswer)) || !q.numericalAcceptance))) return res.status(400).json({ error: 'Numerical questions require a numeric accepted answer, precision, and tolerance.' })
  await prisma.$transaction(async (tx) => {
    for (const q of parsed.data) {
      const data = { moduleId: q.moduleId, primarySkillId: q.primarySkillId, supportingSkillIds: q.supportingSkillIds, type: questionEnum[q.type], prompt: q.prompt, choices: q.choices ?? null, correctAnswer: String(q.correctAnswer), acceptedAnswer: q.numericalAcceptance?.acceptedAnswer ?? null, precision: q.numericalAcceptance?.precision ?? null, tolerance: q.numericalAcceptance?.tolerance ?? null, explanation: q.explanation, difficulty: q.difficulty, sourceReference: q.sourceReference, verified: q.verified, active: q.active ?? true }
      await tx.question.upsert({ where: { id: q.id }, create: { id: q.id, ...data }, update: data })
    }
    const retainedIds = parsed.data.map((q) => q.id)
    if (retainedIds.length) await tx.question.updateMany({ where: { id: { notIn: retainedIds } }, data: { active: false } })
    else await tx.question.updateMany({ where: { active: true }, data: { active: false } })
  })
  res.json({ saved: parsed.data.length })
})
app.get('/api/admin/blueprints', ...admin, async (_req, res) => res.json({ blueprints: (await prisma.assessmentBlueprint.findMany()).map(mapBlueprint) }))
app.put('/api/admin/blueprints', ...admin, async (req, res) => {
  const parsed = z.array(z.object({ id: z.string(), title: z.string().min(3).max(160), type: z.enum(['module', 'midterm', 'final']), totalItems: z.number().int().positive().max(100), moduleCoverage: z.array(z.string()).min(1), skillAllocation: z.record(z.string(), z.number().int().nonnegative()), instructions: z.array(z.string()), active: z.boolean() })).safeParse(req.body.blueprints)
  if (!parsed.success) return res.status(400).json({ error: 'Blueprint validation failed.', details: parsed.error.flatten() })
  const allModules = await prisma.mmwModule.findMany({ include: { skills: { select: { id: true, moduleId: true } } } })
  const moduleIds = new Set(allModules.map((m) => m.id))
  const skillToModule = new Map(allModules.flatMap((m) => m.skills.map((skill) => [skill.id, skill.moduleId])))
  for (const b of parsed.data) {
    const expectedCount = b.type === 'module' ? 20 : 100
    if (b.totalItems !== expectedCount) return res.status(400).json({ error: `${b.title} must contain exactly ${expectedCount} questions.` })
    if (b.moduleCoverage.some((id) => !moduleIds.has(id)) || new Set(b.moduleCoverage).size !== b.moduleCoverage.length) return res.status(400).json({ error: `${b.title} contains an unknown or duplicate module in its coverage.` })
    if (b.type === 'module' && b.moduleCoverage.length !== 1) return res.status(400).json({ error: `${b.title} must cover exactly one module.` })
    if (Object.values(b.skillAllocation).reduce((a, n) => a + n, 0) !== b.totalItems) return res.status(400).json({ error: `Skill allocation for ${b.title} must total ${b.totalItems}.` })
    if (Object.keys(b.skillAllocation).some((id) => !skillToModule.has(id) || !b.moduleCoverage.includes(skillToModule.get(id)))) return res.status(400).json({ error: `${b.title} contains a skill outside its configured module coverage.` })
  }
  await prisma.$transaction(parsed.data.map((b) => prisma.assessmentBlueprint.upsert({ where: { id: b.id }, create: { ...b, type: assessmentEnum[b.type] }, update: { ...b, type: assessmentEnum[b.type] } })))
  res.json({ saved: parsed.data.length })
})
app.put('/api/admin/resources', ...admin, async (req, res) => {
  const parsed = z.array(z.object({ id: z.string(), title: z.string().min(2).max(200), description: z.string().max(2000), moduleId: z.string(), skillId: z.string(), type: z.string(), publisher: z.string(), url: z.string().url().refine((value) => ['http:', 'https:'].includes(new URL(value).protocol), 'Resource URL must use HTTP or HTTPS.'), active: z.boolean() })).safeParse(req.body.resources)
  if (!parsed.success) return res.status(400).json({ error: 'Resource validation failed.', details: parsed.error.flatten() })
  const skillIds = [...new Set(parsed.data.map((r) => r.skillId))]
  const skills = await prisma.skill.findMany({ where: { id: { in: skillIds } } })
  const skillById = new Map(skills.map((skill) => [skill.id, skill]))
  if (parsed.data.some((r) => !skillById.has(r.skillId) || skillById.get(r.skillId).moduleId !== r.moduleId)) return res.status(400).json({ error: 'Every resource must reference a skill belonging to its selected module.' })
  await prisma.$transaction(async (tx) => {
    for (const r of parsed.data) await tx.learningResource.upsert({ where: { id: r.id }, create: r, update: r })
    const retainedIds = parsed.data.map((r) => r.id)
    if (retainedIds.length) await tx.learningResource.updateMany({ where: { id: { notIn: retainedIds } }, data: { active: false } })
    else await tx.learningResource.updateMany({ where: { active: true }, data: { active: false } })
  })
  res.json({ saved: parsed.data.length })
})

// Staff can search active student accounts by official ID or name, then manually add them to their own learner list.
app.get('/api/learners/search', ...auth, requireRoles('TUTOR', 'INSTRUCTOR'), async (req, res) => {
  const query = String(req.query.q ?? '').trim()
  if (query.length < 2 || query.length > 120) return res.status(400).json({ error: 'Enter at least 2 characters to search.' })
  const normalized = query.toUpperCase()
  const rows = await prisma.user.findMany({
    where: { role: 'STUDENT', isActive: true, OR: [
      { studentNumber: { contains: normalized } },
      { name: { contains: query, mode: 'insensitive' } },
    ] },
    select: { id: true, name: true, studentNumber: true, course: true, yearLevel: true, initials: true },
    orderBy: [{ studentNumber: 'asc' }, { name: 'asc' }], take: 15,
  })
  res.json({ students: rows.map((row) => ({ ...row, studentNumber: row.studentNumber ?? undefined })) })
})

app.post('/api/learners/assign', ...auth, requireRoles('TUTOR', 'INSTRUCTOR'), async (req, res) => {
  const parsed = z.object({ studentId: z.string().min(1).max(100) }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Select a student to add.' })
  const student = await prisma.user.findUnique({ where: { id: parsed.data.studentId } })
  if (!student || !student.isActive || student.role !== 'STUDENT') return res.status(404).json({ error: 'Active student account not found.' })

  if (req.user.role === 'TUTOR') {
    const exists = await prisma.tutorAssignment.findUnique({ where: { tutorId_studentId: { tutorId: req.user.id, studentId: student.id } } })
    if (exists) return res.status(409).json({ error: 'This student is already in your learner list.' })
    await prisma.tutorAssignment.create({ data: { tutorId: req.user.id, studentId: student.id } })
    return res.status(201).json({ message: 'Student added to your learner list.' })
  }

  const exists = await prisma.instructorLearnerAssignment.findUnique({ where: { instructorId_studentId: { instructorId: req.user.id, studentId: student.id } } })
  if (exists) return res.status(409).json({ error: 'This student is already in your learner list.' })
  await prisma.instructorLearnerAssignment.create({ data: { instructorId: req.user.id, studentId: student.id } })
  res.status(201).json({ message: 'Student added to your learner list.' })
})

// Manual tutor assignment and session management. No automatic matching is performed.
app.get('/api/tutoring/sessions', ...auth, async (req, res) => {
  if (!['STUDENT', 'TUTOR', 'ADMIN'].includes(req.user.role)) return res.status(403).json({ error: 'Tutoring session access is not available for this role.' })
  const where = req.user.role === 'STUDENT' ? { studentId: req.user.id } : req.user.role === 'TUTOR' ? { tutorId: req.user.id } : {}
  const rows = await prisma.tutoringSession.findMany({ where, include: { student: true, tutor: true }, orderBy: { date: 'asc' } })
  res.json({ sessions: rows.map((s) => ({ id: s.id, studentId: s.studentId, tutorId: s.tutorId, title: s.title, date: s.date.toISOString().slice(0,10), time: s.time, mode: s.mode === 'ONLINE' ? 'Online' : 'In person', status: s.status[0] + s.status.slice(1).toLowerCase(), notes: s.notes, student: publicUser(s.student), tutor: publicUser(s.tutor) })) })
})
app.get('/api/tutoring/assignments', ...tutoringStaff, async (req, res) => {
  const rows = await prisma.tutorAssignment.findMany({ where: req.user.role === 'TUTOR' ? { tutorId: req.user.id } : {}, include: { student: true, tutor: true } })
  res.json({ assignments: rows.map((a) => ({ id: a.id, tutorId: a.tutorId, studentId: a.studentId, tutor: publicUser(a.tutor), student: publicUser(a.student) })) })
})
app.post('/api/tutoring/assignments', ...admin, async (req, res) => {
  const parsed = z.object({ tutorId: z.string(), studentId: z.string() }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Select a tutor and student.' })
  const [tutor, student] = await Promise.all([prisma.user.findUnique({ where: { id: parsed.data.tutorId } }), prisma.user.findUnique({ where: { id: parsed.data.studentId } })])
  if (!tutor?.isActive || !student?.isActive || tutor.role !== 'TUTOR' || student.role !== 'STUDENT') return res.status(400).json({ error: 'Select an active tutor account and an active student account.' })
  const row = await prisma.tutorAssignment.upsert({ where: { tutorId_studentId: parsed.data }, create: parsed.data, update: {} })
  res.status(201).json({ assignment: row })
})
app.post('/api/tutoring/sessions', ...tutoringStaff, async (req, res) => {
  const parsed = z.object({ id: z.string().optional(), tutorId: z.string(), studentId: z.string(), title: z.string().min(2).max(180), date: z.string(), time: z.string().min(1).max(40), mode: z.enum(['Online', 'In person']), notes: z.string().max(2000).optional() }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Provide valid session details.' })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(parsed.data.date)) return res.status(400).json({ error: 'Choose a valid session date.' })
  const sessionDate = new Date(`${parsed.data.date}T00:00:00.000Z`)
  if (Number.isNaN(sessionDate.getTime()) || sessionDate.toISOString().slice(0, 10) !== parsed.data.date) return res.status(400).json({ error: 'Choose a valid session date.' })
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(parsed.data.time)) return res.status(400).json({ error: 'Choose a valid session time in 24-hour format.' })
  if (parsed.data.date < applicationDate()) return res.status(400).json({ error: 'A session cannot be scheduled in the past.' })
  if (req.user.role === 'TUTOR' && req.user.id !== parsed.data.tutorId) return res.status(403).json({ error: 'Tutors may only schedule their own sessions.' })
  const [assignment, tutorAccount, studentAccount] = await Promise.all([
    prisma.tutorAssignment.findUnique({ where: { tutorId_studentId: { tutorId: parsed.data.tutorId, studentId: parsed.data.studentId } } }),
    prisma.user.findUnique({ where: { id: parsed.data.tutorId } }),
    prisma.user.findUnique({ where: { id: parsed.data.studentId } }),
  ])
  if (!tutorAccount?.isActive || tutorAccount.role !== 'TUTOR' || !studentAccount?.isActive || studentAccount.role !== 'STUDENT') return res.status(400).json({ error: 'Choose an active tutor account and an active student account.' })
  if (!assignment) return res.status(403).json({ error: 'A manual tutor assignment is required before scheduling a session.' })
  const row = await prisma.tutoringSession.create({ data: { id: parsed.data.id ?? `session-${randomBytes(8).toString('hex')}`, tutorId: parsed.data.tutorId, studentId: parsed.data.studentId, title: parsed.data.title, date: new Date(parsed.data.date), time: parsed.data.time, mode: parsed.data.mode === 'Online' ? 'ONLINE' : 'IN_PERSON', notes: parsed.data.notes } })
  res.status(201).json({ session: row })
})
app.patch('/api/tutoring/sessions/:id/status', ...tutoringStaff, async (req, res) => {
  const parsed = z.object({ status: z.enum(['Scheduled', 'Completed', 'Cancelled']) }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid session status.' })
  const session = await prisma.tutoringSession.findUnique({ where: { id: req.params.id } })
  if (!session || (req.user.role === 'TUTOR' && session.tutorId !== req.user.id)) return res.status(404).json({ error: 'Session not found.' })
  const updated = await prisma.tutoringSession.update({ where: { id: req.params.id }, data: { status: parsed.data.status.toUpperCase() } })
  res.json({ session: updated })
})

app.use((err, _req, res, _next) => {
  if (err instanceof ZodError) return res.status(400).json({ error: 'Invalid request.', details: err.flatten() })
  if (err?.code === 'P2002') return res.status(409).json({ error: 'A record with this unique value already exists.' })
  if (err?.code === 'P2025') return res.status(404).json({ error: 'Record not found.' })
  console.error(err)
  res.status(err.status || 500).json({ error: err.status ? err.message : 'An unexpected server error occurred.' })
})

// Vercel imports this Express app as a serverless request handler.
// The listener below runs only when this file is started directly for local development.
export default app

const isDirectExecution = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirectExecution) {
  const server = app.listen(PORT, '0.0.0.0', () => console.log(`SkillBridge API listening on http://localhost:${PORT}`))
  const shutdown = async () => {
    server.close()
    await prisma.$disconnect()
    process.exit(0)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}
