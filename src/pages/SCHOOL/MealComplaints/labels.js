import { mealLabel, orderMealCodes } from "../../../utils/schoolMeals.js"

export const createComplaintTypes = {
  MEAL_QUALITY: "Chất lượng bữa ăn",
  FOOD_HYGIENE: "Vệ sinh thực phẩm",
  OTHER: "Khác",
}

// Legacy HEALTH_ISSUE is kept for displaying historical records only.
export const complaintTypes = {
  MEAL_QUALITY: "Chất lượng bữa ăn",
  FOOD_HYGIENE: "Vệ sinh thực phẩm",
  HEALTH_ISSUE: "Vấn đề sức khỏe (cũ)",
  OTHER: "Khác",
}

/**
 * Build ordered meal choices for a class from `selectedClass.meals`,
 * falling back to `schoolMeals` order when available and preserving
 * backend order otherwise.
 */
export const getClassComplaintMeals = (selectedClass, schoolMeals = []) => {
  const rawMeals = Array.isArray(selectedClass?.meals)
    ? selectedClass.meals.filter((entry) => entry?.mealType)
    : []
  if (!rawMeals.length) return []

  const byCode = new Map(rawMeals.map((entry) => [entry.mealType, entry]))
  const orderedCodes =
    Array.isArray(schoolMeals) && schoolMeals.length > 0
      ? orderMealCodes(
          rawMeals.map((entry) => entry.mealType),
          schoolMeals,
        )
      : rawMeals.map((entry) => entry.mealType)

  return orderedCodes.map((code) => {
    const entry = byCode.get(code)
    return {
      mealType: code,
      label: mealLabel(code, schoolMeals, entry?.mealName),
      dailyMealPortionId: entry?.dailyMealPortionId ?? null,
      canComplain: Boolean(entry?.canComplain && entry?.dailyMealPortionId),
    }
  })
}

export const isComplaintMealEligible = (selectedClass, mealId, schoolMeals = []) =>
  Boolean(mealId) &&
  getClassComplaintMeals(selectedClass, schoolMeals).some(
    (meal) => meal.canComplain && meal.dailyMealPortionId === mealId,
  )

export const formatMealDate = date => {
  if (!date || typeof date !== "string") return "—"
  const parts = date.slice(0, 10).split("-")
  return parts.length === 3 ? parts.reverse().join("/") : date
}

const dateTime = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Ho_Chi_Minh",
})

export const formatTimestamp = timestamp => {
  if (!timestamp) return "—"
  const parsed = new Date(timestamp)
  return Number.isNaN(parsed.getTime()) ? "—" : dateTime.format(parsed)
}

export const errorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback
