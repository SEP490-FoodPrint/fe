import { NO_DATA_TEXT } from "../../../../constants/ui.js"
import { earlyCookPointMessage, missingServingTimes, timelineViolations } from "../../../../utils/mealTimeline.js"

export const MEAL_NAME_MAX_LENGTH = 100
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const TIME_FIELDS = ["servingStart", "servingEnd", "cookCutoff"]
export const INVALID_TIME_MESSAGE = "Giờ phải có định dạng HH:mm từ 00:00 đến 23:59."

export const sortMeals = meals => [...meals].sort((a, b) => a.sortOrder - b.sortOrder)

export function toMealForm(meal) {
  return {
    name: meal?.name ?? "",
    servingStart: meal?.servingStart ?? "",
    servingEnd: meal?.servingEnd ?? "",
    cookCutoff: meal?.cookCutoff ?? "",
    isActive: meal?.isActive ?? true,
    isRequired: meal?.isRequired ?? true,
  }
}

export function findOverlappingMeal(form, meals, mealId) {
  const { servingStart, servingEnd, isActive } = form
  if (!isActive || !servingStart || !servingEnd || servingStart >= servingEnd) return undefined

  return meals.find(meal =>
    meal.id !== mealId &&
    meal.isActive &&
    meal.servingStart &&
    meal.servingEnd &&
    servingStart < meal.servingEnd &&
    meal.servingStart < servingEnd,
  )
}

export function validateMeal(form, meals, currentMeal, times) {
  const errors = {}
  const payload = buildMealPayload(form, currentMeal)
  const nextMeal = { ...payload, isActive: payload.isActive ?? currentMeal?.isActive ?? true }
  const { name, servingStart, servingEnd, cookCutoff } = nextMeal

  if (!name) errors.name = "Nhập tên bữa ăn."
  else if (name.length > MEAL_NAME_MAX_LENGTH) errors.name = "Tên bữa ăn tối đa 100 ký tự."
  if (currentMeal?.isDefault && form.isRequired === false) {
    errors.isRequired = "Bữa mặc định luôn là bữa bắt buộc."
  }

  for (const { field, message } of missingServingTimes(nextMeal)) errors[field] = message
  for (const field of TIME_FIELDS) {
    if (form[field] && !TIME_PATTERN.test(form[field])) errors[field] = INVALID_TIME_MESSAGE
  }

  if (!errors.servingStart && !errors.servingEnd && servingStart && servingEnd) {
    if (servingStart >= servingEnd) {
      errors.servingEnd = "Giờ kết thúc phát phải sau giờ bắt đầu phát."
    } else {
      const conflict = findOverlappingMeal(nextMeal, meals, currentMeal?.id)
      if (conflict) errors.servingEnd = `Khung giờ phát bị chồng với bữa "${conflict.name}".`
    }
  }
  if (!errors.cookCutoff && !errors.servingStart && cookCutoff && servingStart && cookCutoff > servingStart) {
    errors.cookCutoff = "Hạn nấu xong không được muộn hơn giờ bắt đầu phát."
  }

  if (times) {
    const otherMeals = meals.filter(meal => meal.id !== currentMeal?.id)
    for (const violation of timelineViolations([...otherMeals, nextMeal], times)) {
      if (violation.meal === nextMeal) {
        const field = nextMeal.cookCutoff ? "cookCutoff" : "servingStart"
        errors[field] ??= earlyCookPointMessage(violation, "currentMeal")
      } else {
        (errors.timeline ??= []).push(violation.message ?? earlyCookPointMessage(violation, "otherMeal"))
      }
    }
  }

  return errors
}

export function validateMealRemoval(meals, removedMeal, times) {
  if (!times) return []
  return timelineViolations(meals.filter(meal => meal.id !== removedMeal.id), times)
    .map(violation => violation.message ?? earlyCookPointMessage(violation, "otherMeal"))
}

export function mealServerErrors(failure) {
  const status = failure?.response?.status
  const data = failure?.response?.data
  if (status === 422) {
    if (data?.error?.code === "DEFAULT_MEAL_REQUIRED" && data?.message) {
      return { isRequired: data.message }
    }
    return {}
  }
  if (status !== 400) return {}
  const fields = data?.error?.fields ?? data?.errors
  const errors = {}
  for (const item of Array.isArray(fields) ? fields : []) {
    const { field, message } = item ?? {}
    if (!message) continue
    if (field === "timeline") (errors.timeline ??= []).push(message)
    else if (field === "name" || field === "isActive" || field === "isRequired" || TIME_FIELDS.includes(field)) {
      errors[field] ??= message
    }
  }
  return errors
}

export function buildMealPayload(form, currentMeal) {
  const payload = {
    name: form.name.trim(),
    servingStart: form.servingStart || null,
    servingEnd: form.servingEnd || null,
    cookCutoff: form.cookCutoff || null,
    isRequired: currentMeal?.isDefault ? true : Boolean(form.isRequired),
  }
  if (currentMeal && !currentMeal.isDefault) payload.isActive = form.isActive

  return payload
}

export const formatServingWindow = ({ servingStart, servingEnd }) => {
  if (servingStart && servingEnd) return `${servingStart}–${servingEnd}`
  if (servingStart) return `Từ ${servingStart}`
  if (servingEnd) return `Đến ${servingEnd}`
  return NO_DATA_TEXT
}

export const mealUsageLabel = inUse => inUse ? "Đang sử dụng" : "Chưa sử dụng"

export const mealRequirementLabel = isRequired => isRequired ? "Bắt buộc" : "Tùy chọn"
