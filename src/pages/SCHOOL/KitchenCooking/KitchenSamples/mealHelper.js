import { mealLabel, orderMealCodes } from "../../../../utils/schoolMeals.js"

/**
 * Build meal filter options from meal codes present in data + active school meals,
 * ordered by school meal configuration.
 */
export function buildSampleMealFilterOptions(
  dataMealCodes = [],
  schoolMeals = [],
  activeMeals = [],
) {
  const activeCodes = Array.isArray(activeMeals)
    ? activeMeals.map((m) => m?.code).filter(Boolean)
    : []
  const orderedCodes = orderMealCodes(
    [...(dataMealCodes || []), ...activeCodes],
    schoolMeals,
  )
  return orderedCodes.map((code) => ({
    value: code,
    label: mealLabel(code, schoolMeals),
  }))
}

/**
 * Format per-meal sample counts for a day header subtitle.
 */
export function formatDayMealCounts(mealCounts = {}, schoolMeals = []) {
  const nonZeroCodes = Object.keys(mealCounts).filter(
    (code) => Number(mealCounts[code]) > 0,
  )
  const orderedCodes = orderMealCodes(nonZeroCodes, schoolMeals)
  return orderedCodes
    .map((code) => `${mealCounts[code]} ${mealLabel(code, schoolMeals)}`)
    .join(" · ")
}
