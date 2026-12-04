import { mealLabel, orderMealCodes } from "../../../utils/schoolMeals.js"

function normalizeDayMeals(day) {
  if (Array.isArray(day?.meals)) {
    return day.meals
      .filter((entry) => entry?.mealType)
      .map((entry) => ({
        mealType: entry.mealType,
        mealName: entry.mealName || "",
        dishes: Array.isArray(entry.dishes) ? entry.dishes : [],
      }))
  }
  const fallback = []
  if (day?.lunch !== undefined) {
    fallback.push({
      mealType: "LUNCH",
      mealName: "",
      dishes: Array.isArray(day.lunch) ? day.lunch : [],
    })
  }
  if (day?.snack !== undefined) {
    fallback.push({
      mealType: "AFTERNOON",
      mealName: "",
      dishes: Array.isArray(day.snack) ? day.snack : [],
    })
  }
  return fallback
}

/**
 * Build meal rows for MenuSchedule from `days` (preferring `day.meals`),
 * ordered by `schoolMeals` config when loaded or backend `meals` order otherwise.
 */
export function buildApprovalMealRows(days = [], schoolMeals = []) {
  if (!Array.isArray(days) || !days.length) return []

  const perDayMaps = days.map((day) => {
    const map = new Map()
    for (const entry of normalizeDayMeals(day)) {
      if (!map.has(entry.mealType)) {
        map.set(entry.mealType, entry)
      }
    }
    return map
  })

  const seenCodes = []
  const seenSet = new Set()
  for (const map of perDayMaps) {
    for (const code of map.keys()) {
      if (!seenSet.has(code)) {
        seenSet.add(code)
        seenCodes.push(code)
      }
    }
  }

  const orderedCodes =
    Array.isArray(schoolMeals) && schoolMeals.length > 0
      ? orderMealCodes(seenCodes, schoolMeals)
      : seenCodes

  return orderedCodes.map((mealType) => {
    let responseMealName = ""
    const dishesByDay = perDayMaps.map((map) => {
      const entry = map.get(mealType)
      if (!responseMealName && entry?.mealName) {
        responseMealName = entry.mealName
      }
      return entry?.dishes || []
    })

    return {
      mealType,
      label: mealLabel(mealType, schoolMeals, responseMealName),
      dishesByDay,
    }
  })
}
