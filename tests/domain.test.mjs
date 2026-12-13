import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildAttemptVisibilityFilter,
  calculateErrorRate,
  isAttemptEligible,
  isValidStudentNumber,
  isNumericalAnswerCorrect,
  mergeSort,
  quickSort,
  selectStratifiedQuestions,
} from '../server/domain.mjs'

const comparePriority = (a, b) => (b.errorRate - a.errorRate) || a.order - b.order
const demoSkills = [
  { skill: 'A', errorRate: 25, order: 1 },
  { skill: 'B', errorRate: 75, order: 2 },
  { skill: 'C', errorRate: 75, order: 3 },
  { skill: 'D', errorRate: 0, order: 4 },
]

test('Merge Sort orders skill priorities by descending error rate and curriculum tie-breaker', () => {
  assert.deepEqual(mergeSort(demoSkills, comparePriority).map((item) => item.skill), ['B', 'C', 'A', 'D'])
})

test('Quick Sort produces the same deterministic priority order', () => {
  const expected = mergeSort(demoSkills, comparePriority).map((item) => item.skill)
  assert.deepEqual(quickSort(demoSkills, comparePriority).map((item) => item.skill), expected)
})

test('error rate excludes unanswered responses and handles Not Assessed', () => {
  assert.equal(calculateErrorRate(3, 4), 75)
  assert.equal(calculateErrorRate(0, 5), 0)
  assert.equal(calculateErrorRate(4, 4), 100)
  assert.equal(calculateErrorRate(0, 0), null)
  assert.throws(() => calculateErrorRate(3, 2), RangeError)
})

test('80 percent completion threshold works for 20 and 100 item assessments', () => {
  assert.equal(isAttemptEligible(16, 20), true)
  assert.equal(isAttemptEligible(15, 20), false)
  assert.equal(isAttemptEligible(80, 100), true)
  assert.equal(isAttemptEligible(79, 100), false)
  assert.equal(isAttemptEligible(0, 0), false)
})

test('numerical answer acceptance uses per-question precision and tolerance', () => {
  assert.equal(isNumericalAnswerCorrect('3.1416', 3.14, 2, 0), true)
  assert.equal(isNumericalAnswerCorrect('3.16', 3.14, 2, 0.02), true)
  assert.equal(isNumericalAnswerCorrect('3.17', 3.14, 2, 0.02), false)
  assert.equal(isNumericalAnswerCorrect('', 3.14, 2, 0.02), false)
  assert.equal(isNumericalAnswerCorrect('NaN', 3.14, 2, 0.02), false)
})

function questionBankForAllocation(allocation, repeats = 2) {
  return Object.entries(allocation).flatMap(([primarySkillId, count]) =>
    Array.from({ length: count * repeats }, (_, index) => ({
      id: `${primarySkillId}-q${index + 1}`,
      primarySkillId,
    })),
  )
}

test('stratified selection preserves a 20-question module allocation without duplicates', () => {
  const allocation = { 'm1-s1': 8, 'm1-s2': 6, 'm1-s3': 6 }
  const bank = questionBankForAllocation(allocation)
  const { selected, shortage } = selectStratifiedQuestions(bank, allocation, [], () => 0.42)
  assert.equal(shortage, null)
  assert.equal(selected.length, 20)
  assert.equal(new Set(selected.map((question) => question.id)).size, 20)
  for (const [skillId, required] of Object.entries(allocation)) {
    assert.equal(selected.filter((question) => question.primarySkillId === skillId).length, required)
  }
})

test('stratified selection preserves a 100-question examination allocation', () => {
  const allocation = Object.fromEntries(Array.from({ length: 10 }, (_, index) => [`m${index + 1}-s1`, 10]))
  const bank = questionBankForAllocation(allocation)
  const { selected, shortage } = selectStratifiedQuestions(bank, allocation, [], () => 0.63)
  assert.equal(shortage, null)
  assert.equal(selected.length, 100)
  assert.equal(new Set(selected.map((question) => question.id)).size, 100)
  for (const [skillId, required] of Object.entries(allocation)) {
    assert.equal(selected.filter((question) => question.primarySkillId === skillId).length, required)
  }
})

test('retakes prefer unused questions and reuse earlier items only to fill a shortfall', () => {
  const bank = [{ id: 'fresh-a', primarySkillId: 's1' }, { id: 'used-a', primarySkillId: 's1' }, { id: 'used-b', primarySkillId: 's1' }]
  const freshOnly = selectStratifiedQuestions(bank, { s1: 1 }, ['used-a', 'used-b'], () => 0)
  assert.deepEqual(freshOnly.selected.map((question) => question.id), ['fresh-a'])
  const reuseNeeded = selectStratifiedQuestions(bank, { s1: 3 }, ['used-a', 'used-b'], () => 0)
  assert.equal(reuseNeeded.selected.length, 3)
  assert.equal(new Set(reuseNeeded.selected.map((question) => question.id)).size, 3)
})

test('stratified selection reports insufficient bank capacity instead of returning a partial attempt', () => {
  const result = selectStratifiedQuestions([{ id: 'q1', primarySkillId: 's1' }], { s1: 2 })
  assert.equal(result.selected.length, 0)
  assert.match(result.shortage, /Insufficient active verified questions/)
})

test('PDM student number accepts only PDM-YYYY-NNNN format', () => {
  assert.equal(isValidStudentNumber('PDM-2021-0036'), true)
  assert.equal(isValidStudentNumber('pdm-2021-0036'), true)
  assert.equal(isValidStudentNumber('PDM-21-0036'), false)
  assert.equal(isValidStudentNumber('PDM-2021-036'), false)
  assert.equal(isValidStudentNumber('2021-0036'), false)
  assert.equal(isValidStudentNumber(''), false)
})

test('attempt visibility filters scope tutors and instructors to their own learner rosters', () => {
  assert.deepEqual(buildAttemptVisibilityFilter('ADMIN', 'admin-1'), {
    status: { not: 'IN_PROGRESS' },
  })
  assert.deepEqual(buildAttemptVisibilityFilter('INSTRUCTOR', 'instructor-1'), {
    status: { not: 'IN_PROGRESS' },
    student: { studentInstructorAssignments: { some: { instructorId: 'instructor-1' } } },
  })
  assert.deepEqual(buildAttemptVisibilityFilter('TUTOR', 'tutor-1'), {
    status: { not: 'IN_PROGRESS' },
    student: { studentAssignments: { some: { tutorId: 'tutor-1' } } },
  })
  assert.deepEqual(buildAttemptVisibilityFilter('STUDENT', 'student-1'), {
    status: { not: 'IN_PROGRESS' },
    studentId: 'student-1',
  })
})
