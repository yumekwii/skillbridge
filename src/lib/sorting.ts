import type { SkillResult } from '../types'

export function compareSkillPriority(a: SkillResult, b: SkillResult): number {
  const aRate = a.errorRate ?? -1
  const bRate = b.errorRate ?? -1
  if (aRate !== bRate) return bRate - aRate
  if (a.curriculumOrder !== undefined && b.curriculumOrder !== undefined && a.curriculumOrder !== b.curriculumOrder) {
    return a.curriculumOrder - b.curriculumOrder
  }
  const aMatch = a.skillId.match(/^m(\d+)-s(\d+)$/)
  const bMatch = b.skillId.match(/^m(\d+)-s(\d+)$/)
  if (aMatch && bMatch) {
    const curriculumOrder = Number(aMatch[1]) - Number(bMatch[1]) || Number(aMatch[2]) - Number(bMatch[2])
    if (curriculumOrder !== 0) return curriculumOrder
  }
  return a.skillName.localeCompare(b.skillName)
}

export function mergeSort<T>(items: T[], compare: (a: T, b: T) => number): T[] {
  if (items.length <= 1) return [...items]
  const mid = Math.floor(items.length / 2)
  const left = mergeSort(items.slice(0, mid), compare)
  const right = mergeSort(items.slice(mid), compare)
  const result: T[] = []
  let i = 0, j = 0
  while (i < left.length && j < right.length) {
    if (compare(left[i], right[j]) <= 0) result.push(left[i++])
    else result.push(right[j++])
  }
  return result.concat(left.slice(i), right.slice(j))
}

export function quickSort<T>(items: T[], compare: (a: T, b: T) => number): T[] {
  if (items.length <= 1) return [...items]
  const pivot = items[Math.floor(items.length / 2)]
  const lower: T[] = [], equal: T[] = [], higher: T[] = []
  for (const item of items) {
    const result = compare(item, pivot)
    if (result < 0) lower.push(item)
    else if (result > 0) higher.push(item)
    else equal.push(item)
  }
  return [...quickSort(lower, compare), ...equal, ...quickSort(higher, compare)]
}

export function benchmarkSorts(size = 5000) {
  const dataset = Array.from({ length: size }, (_, i) => ({
    skillId: `sample-${i}`,
    moduleId: `module-${(i % 10) + 1}`,
    skillName: `Demonstration skill ${i + 1}`,
    correct: 0,
    incorrect: Math.floor(Math.random() * 100),
    unanswered: 0,
    answered: 100,
    errorRate: Math.floor(Math.random() * 101),
    rank: null,
  } satisfies SkillResult))
  const startMerge = performance.now()
  const mergeOutput = mergeSort(dataset, compareSkillPriority)
  const mergeMs = performance.now() - startMerge
  const startQuick = performance.now()
  const quickOutput = quickSort(dataset, compareSkillPriority)
  const quickMs = performance.now() - startQuick
  const identical = mergeOutput.every((item, i) => item.skillId === quickOutput[i]?.skillId)
  return { size, mergeMs, quickMs, identical, preview: mergeOutput.slice(0, 8) }
}
