import type { Module } from '../types'

/**
 * Allocate an assessment's item count evenly across its selected modules,
 * then across each module's primary skills in curriculum order.
 */
export function buildBlueprintSkillAllocation(selectedModules: Module[], totalItems: number): Record<string, number> {
  if (!Number.isInteger(totalItems) || totalItems < 1) {
    throw new Error('Assessment item count must be a positive integer.')
  }
  if (selectedModules.length === 0) {
    throw new Error('At least one module must be selected.')
  }

  const allocation: Record<string, number> = {}
  const moduleBase = Math.floor(totalItems / selectedModules.length)
  const moduleRemainder = totalItems % selectedModules.length

  selectedModules.forEach((module, moduleIndex) => {
    if (module.skills.length === 0) return
    const moduleItemCount = moduleBase + (moduleIndex < moduleRemainder ? 1 : 0)
    const skillBase = Math.floor(moduleItemCount / module.skills.length)
    const skillRemainder = moduleItemCount % module.skills.length

    module.skills.forEach((skill, skillIndex) => {
      allocation[skill.id] = skillBase + (skillIndex < skillRemainder ? 1 : 0)
    })
  })

  const allocatedTotal = Object.values(allocation).reduce((sum, count) => sum + count, 0)
  if (allocatedTotal !== totalItems) {
    throw new Error(`Unable to allocate all items: allocated ${allocatedTotal} of ${totalItems}.`)
  }
  return allocation
}
