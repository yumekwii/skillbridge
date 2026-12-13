/** Domain utilities shared by the API and automated tests. */
export function mergeSort(items, compare) {
  if (items.length <= 1) return [...items]
  const middle = Math.floor(items.length / 2)
  const left = mergeSort(items.slice(0, middle), compare)
  const right = mergeSort(items.slice(middle), compare)
  const merged = []
  let i = 0
  let j = 0
  while (i < left.length && j < right.length) {
    if (compare(left[i], right[j]) <= 0) merged.push(left[i++])
    else merged.push(right[j++])
  }
  return [...merged, ...left.slice(i), ...right.slice(j)]
}

export function quickSort(items, compare) {
  if (items.length <= 1) return [...items]
  const pivot = items[Math.floor(items.length / 2)]
  const lower = []
  const equal = []
  const higher = []
  for (const item of items) {
    const result = compare(item, pivot)
    if (result < 0) lower.push(item)
    else if (result > 0) higher.push(item)
    else equal.push(item)
  }
  return [...quickSort(lower, compare), ...equal, ...quickSort(higher, compare)]
}

function shuffle(items, random = Math.random) {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1))
    ;[copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]]
  }
  return copy
}

/** Select exact per-primary-skill quotas; recently used items are reused only to fill a shortage. */
export function selectStratifiedQuestions(questionBank, allocation, recentlyUsedIds = [], random = Math.random) {
  const recentlyUsed = recentlyUsedIds instanceof Set ? recentlyUsedIds : new Set(recentlyUsedIds)
  const selected = []
  const selectedIds = new Set()
  for (const [skillId, required] of Object.entries(allocation ?? {})) {
    if (!Number.isSafeInteger(required) || required < 0) return { selected: [], shortage: `Invalid question count configured for skill ${skillId}.` }
    const pool = questionBank.filter((question) => question.primarySkillId === skillId && !selectedIds.has(question.id))
    const fresh = shuffle(pool.filter((question) => !recentlyUsed.has(question.id)), random)
    const reused = shuffle(pool.filter((question) => recentlyUsed.has(question.id)), random)
    const chosen = fresh.slice(0, required)
    if (chosen.length < required) chosen.push(...reused.slice(0, required - chosen.length))
    if (chosen.length !== required) {
      return { selected: [], shortage: `Insufficient active verified questions for skill ${skillId}. Required ${required}; available ${pool.length}.` }
    }
    for (const question of chosen) {
      selected.push(question)
      selectedIds.add(question.id)
    }
  }
  return { selected: shuffle(selected, random), shortage: null }
}

export function calculateErrorRate(incorrect, answered) {
  if (!Number.isInteger(incorrect) || !Number.isInteger(answered) || incorrect < 0 || answered < 0 || incorrect > answered) {
    throw new RangeError('Error-rate counts must be non-negative integers and incorrect cannot exceed answered.')
  }
  return answered === 0 ? null : (incorrect / answered) * 100
}

export function isAttemptEligible(answered, total, threshold = 0.8) {
  if (!Number.isInteger(answered) || !Number.isInteger(total) || total <= 0 || answered < 0 || answered > total) return false
  return answered / total >= threshold
}

export function isNumericalAnswerCorrect(value, acceptedAnswer, precision = null, tolerance = 0) {
  if (typeof value !== 'string' || value.trim() === '') return false
  const submitted = Number(value)
  const expected = Number(acceptedAnswer)
  if (!Number.isFinite(submitted) || !Number.isFinite(expected) || !Number.isFinite(tolerance) || tolerance < 0) return false
  const round = (number) => precision === null || precision === undefined ? number : Number(number.toFixed(precision))
  const difference = Math.abs(round(submitted) - round(expected))
  // Absorb only floating-point representation noise at the tolerance boundary.
  return difference <= tolerance + 1e-10
}

/** Official PDM student number format: PDM-YYYY-NNNN. */
export function isValidStudentNumber(value) {
  return typeof value === 'string' && /^PDM-\d{4}-\d{4}$/i.test(value.trim())
}

/** Prisma where filter that limits each role to its permitted submitted attempts. */
export function buildAttemptVisibilityFilter(role, userId) {
  const submittedOnly = { status: { not: 'IN_PROGRESS' } }
  if (role === 'ADMIN') return submittedOnly
  if (role === 'INSTRUCTOR') {
    return { ...submittedOnly, student: { studentInstructorAssignments: { some: { instructorId: userId } } } }
  }
  if (role === 'TUTOR') {
    return { ...submittedOnly, student: { studentAssignments: { some: { tutorId: userId } } } }
  }
  return { ...submittedOnly, studentId: userId }
}
