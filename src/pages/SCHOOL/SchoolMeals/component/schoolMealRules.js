import { NO_DATA_TEXT } from "../../../../constants/ui.js"

export const MEAL_NAME_MAX_LENGTH = 100
const MAX_SORT_ORDER = 32767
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
    sortOrder: meal?.sortOrder?.toString() ?? "",
    isActive: meal?.isActive ?? true,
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

function lastSortOrder(meals, currentMeal) {
  const lastOtherOrder = meals.reduce(
    (last, meal) => meal.id === currentMeal.id ? last : Math.max(last, meal.sortOrder),
    0,
  )
  return Math.max(currentMeal.sortOrder, lastOtherOrder + 1)
}

export function validateMeal(form, meals, currentMeal) {
  const errors = {}
  const name = form.name.trim()
  const { servingStart, servingEnd, cookCutoff } = form
  const sortOrder = form.sortOrder.trim()

  if (!name) errors.name = "Nhập tên bữa ăn."
  else if (name.length > MEAL_NAME_MAX_LENGTH) errors.name = "Tên bữa ăn tối đa 100 ký tự."

  for (const field of TIME_FIELDS) {
    if (form[field] && !TIME_PATTERN.test(form[field])) errors[field] = INVALID_TIME_MESSAGE
  }

  if (!errors.servingStart && !errors.servingEnd && servingStart && servingEnd) {
    if (servingStart >= servingEnd) {
      errors.servingEnd = "Giờ kết thúc phát phải sau giờ bắt đầu phát."
    } else {
      const conflict = findOverlappingMeal(form, meals, currentMeal?.id)
      if (conflict) errors.servingEnd = `Khung giờ phát bị chồng với bữa "${conflict.name}".`
    }
  }
  if (!errors.cookCutoff && !errors.servingStart && cookCutoff && servingStart && cookCutoff > servingStart) {
    errors.cookCutoff = "Hạn nấu xong không được muộn hơn giờ bắt đầu phát."
  }

  if (sortOrder && (!/^\d+$/.test(sortOrder) || Number(sortOrder) < 1 || Number(sortOrder) > MAX_SORT_ORDER)) {
    errors.sortOrder = "Thứ tự phải là số nguyên từ 1 đến 32767."
  }
  if (!sortOrder && currentMeal && lastSortOrder(meals, currentMeal) > MAX_SORT_ORDER) {
    errors.sortOrder = "Không thể tự xếp cuối danh sách. Hãy nhập thứ tự từ 1 đến 32767."
  }

  return errors
}

export function buildMealPayload(form, meals, currentMeal) {
  const payload = {
    name: form.name.trim(),
    servingStart: form.servingStart || null,
    servingEnd: form.servingEnd || null,
    cookCutoff: form.cookCutoff || null,
  }
  const sortOrder = form.sortOrder.trim()

  if (sortOrder) payload.sortOrder = Number(sortOrder)
  if (currentMeal) {
    if (!sortOrder) payload.sortOrder = lastSortOrder(meals, currentMeal)
    if (!currentMeal.isDefault) payload.isActive = form.isActive
  }

  return payload
}

export const formatServingWindow = ({ servingStart, servingEnd }) => {
  if (servingStart && servingEnd) return `${servingStart}–${servingEnd}`
  if (servingStart) return `Từ ${servingStart}`
  if (servingEnd) return `Đến ${servingEnd}`
  return NO_DATA_TEXT
}

export const mealUsageLabel = inUse => inUse ? "Đang sử dụng" : "Chưa sử dụng"
