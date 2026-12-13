import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { modules, demoUsers, questionBank, blueprints, resources, tutoringSessions } from '../src/data/mockData'

const prisma = new PrismaClient()
const roleMap = { student: 'STUDENT', tutor: 'TUTOR', instructor: 'INSTRUCTOR', admin: 'ADMIN' } as const
const typeMap = { module: 'MODULE', midterm: 'MIDTERM', final: 'FINAL' } as const
const questionTypeMap = { 'multiple-choice': 'MULTIPLE_CHOICE', numerical: 'NUMERICAL' } as const
const seedDemoAccounts = process.env.NODE_ENV !== 'production'
const password = process.env.DEMO_PASSWORD || 'SkillBridge123!'

async function main() {
  if (seedDemoAccounts) {
    const passwordHash = await bcrypt.hash(password, 12)

    for (const user of demoUsers) {
      await prisma.user.upsert({
        where: { id: user.id },
        create: {
          id: user.id, name: user.name, email: user.email.toLowerCase(), role: roleMap[user.role],
          studentNumber: user.studentNumber,
          initials: user.initials, course: user.course, yearLevel: user.yearLevel, passwordHash,
        },
        update: {
          name: user.name, email: user.email.toLowerCase(), role: roleMap[user.role],
          studentNumber: user.studentNumber,
          initials: user.initials, course: user.course, yearLevel: user.yearLevel,
        },
      })
    }
  }

  for (const module of modules) {
    await prisma.mmwModule.upsert({
      where: { id: module.id },
      create: {
        id: module.id, number: module.number, title: module.title,
        description: module.description, color: module.color,
      },
      update: { number: module.number, title: module.title, description: module.description, color: module.color },
    })
    for (const skill of module.skills) {
      await prisma.skill.upsert({ where: { id: skill.id }, create: skill, update: skill })
    }
    for (const lesson of module.lessons) {
      await prisma.lesson.upsert({ where: { id: lesson.id }, create: { ...lesson, moduleId: module.id }, update: { ...lesson, moduleId: module.id } })
    }
  }

  for (const question of questionBank) {
    await prisma.question.upsert({
      where: { id: question.id },
      create: {
        id: question.id, moduleId: question.moduleId, primarySkillId: question.primarySkillId,
        supportingSkillIds: question.supportingSkillIds, type: questionTypeMap[question.type],
        prompt: question.prompt, choices: question.choices ?? undefined,
        correctAnswer: String(question.correctAnswer),
        acceptedAnswer: question.numericalAcceptance?.acceptedAnswer ?? null,
        precision: question.numericalAcceptance?.precision ?? null,
        tolerance: question.numericalAcceptance?.tolerance ?? null,
        explanation: question.explanation, difficulty: question.difficulty,
        sourceReference: question.sourceReference, verified: question.verified,
      },
      update: {
        moduleId: question.moduleId, primarySkillId: question.primarySkillId,
        supportingSkillIds: question.supportingSkillIds, type: questionTypeMap[question.type],
        prompt: question.prompt, choices: question.choices ?? undefined,
        correctAnswer: String(question.correctAnswer),
        acceptedAnswer: question.numericalAcceptance?.acceptedAnswer ?? null,
        precision: question.numericalAcceptance?.precision ?? null,
        tolerance: question.numericalAcceptance?.tolerance ?? null,
        explanation: question.explanation, difficulty: question.difficulty,
        sourceReference: question.sourceReference, verified: question.verified,
      },
    })
  }

  for (const blueprint of blueprints) {
    await prisma.assessmentBlueprint.upsert({
      where: { id: blueprint.id },
      create: { ...blueprint, type: typeMap[blueprint.type] },
      update: { ...blueprint, type: typeMap[blueprint.type] },
    })
  }

  for (const resource of resources) {
    await prisma.learningResource.upsert({ where: { id: resource.id }, create: resource, update: resource })
  }

  // Demo accounts, tutor assignments, and sessions are local-only. Never create them in production.
  if (seedDemoAccounts) {
    const pairs = new Set(tutoringSessions.map((session) => `${session.tutorId}:${session.studentId}`))
    for (const pair of pairs) {
      const [tutorId, studentId] = pair.split(':')
      await prisma.tutorAssignment.upsert({
        where: { tutorId_studentId: { tutorId, studentId } },
        create: { tutorId, studentId }, update: {},
      })
    }

    for (const session of tutoringSessions) {
      await prisma.tutoringSession.upsert({
        where: { id: session.id },
        create: {
          id: session.id, studentId: session.studentId, tutorId: session.tutorId,
          title: session.title, date: new Date(`${session.date}T00:00:00.000Z`), time: session.time,
          mode: session.mode === 'Online' ? 'ONLINE' : 'IN_PERSON',
          status: session.status.toUpperCase() as 'SCHEDULED' | 'COMPLETED' | 'CANCELLED', notes: session.notes,
        },
        update: {
          studentId: session.studentId, tutorId: session.tutorId, title: session.title,
          date: new Date(`${session.date}T00:00:00.000Z`), time: session.time,
          mode: session.mode === 'Online' ? 'ONLINE' : 'IN_PERSON',
          status: session.status.toUpperCase() as 'SCHEDULED' | 'COMPLETED' | 'CANCELLED', notes: session.notes,
        },
      })
    }
  }

  console.log(`Seeded ${seedDemoAccounts ? demoUsers.length : 0} demo accounts, ${modules.length} modules, ${questionBank.length} questions, ${blueprints.length} assessment blueprints, and ${resources.length} resources.`)
  if (seedDemoAccounts) console.log('Local demo-account password comes from DEMO_PASSWORD or the local development default.')
  else console.log('Production mode: demo accounts, tutor assignments, and tutoring sessions were skipped.')
}

main().catch((error) => { console.error(error); process.exitCode = 1 }).finally(async () => prisma.$disconnect())
