import { menuAppliesToGrade } from "./scope.js"

const STATUS_PRIORITY = {
  REVISION_REQUIRED: 0,
  REVISION_REQUESTED: 0,
  DRAFT: 1,
  PENDING_APPROVAL: 2,
  APPROVED: 3,
}

const VALID_MODES = new Set(["create", "complete", "edit"])

export function normalizeMenuDateISO(value) {
  if (!value) return ""
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10)
  const parts = text.split("/")
  if (parts.length === 3) {
    const [day, month, year] = parts
    if (year.length === 4) {
      return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
    }
  }
  return ""
}

export function formatMenuDateVN(value) {
  const iso = normalizeMenuDateISO(value)
  if (!iso) return ""
  const [year, month, day] = iso.split("-")
  return `${day}/${month}/${year}`
}

export function buildMenuAuthoringUrl({
  basePath = "/school/menu-planning/create",
  weekStartDate = "",
  mode = "",
  menuId = "",
  gradeIds = [],
  mealType = "",
  returnTo = "",
} = {}) {
  const params = new URLSearchParams()
  const weekISO = normalizeMenuDateISO(weekStartDate)
  if (weekISO) params.set("week", weekISO)
  if (VALID_MODES.has(mode)) params.set("mode", mode)
  if (menuId) params.set("menuId", menuId)
  const cleanGrades = [...new Set((gradeIds || []).filter(Boolean))]
  if (cleanGrades.length) params.set("grades", cleanGrades.join(","))
  if (mealType) params.set("mealType", mealType)
  if (returnTo) params.set("returnTo", returnTo)
  const query = params.toString()
  return query ? `${basePath}?${query}` : basePath
}

export function parseMenuAuthoringTarget(location = {}) {
  const params = new URLSearchParams(location.search || "")
  const state = location.state || {}
  const initialDate =
    normalizeMenuDateISO(state.initialDate) ||
    normalizeMenuDateISO(params.get("week")) ||
    normalizeMenuDateISO(params.get("date"))
  const rawMode = state.initialMode || params.get("mode") || ""
  const initialMode = VALID_MODES.has(rawMode) ? rawMode : ""
  const initialMenuId = state.initialMenuId || params.get("menuId") || ""
  const paramGrades = (params.get("grades") || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
  const stateGrades = Array.isArray(state.initialGradeIds)
    ? state.initialGradeIds.filter(Boolean)
    : []
  const initialGradeIds = [...new Set(stateGrades.length ? stateGrades : paramGrades)]
  const initialMealType = state.initialMealType || params.get("mealType") || ""
  const returnTo = state.returnTo || params.get("returnTo") || ""

  return {
    initialDate,
    initialMode,
    initialMenuId,
    initialGradeIds,
    initialMealType,
    returnTo,
  }
}

export function gradesForMenuScope(menu, gradeOptions = []) {
  const allIds = gradeOptions.map((grade) => grade.id)
  if (!menu) return []
  if (menu.isSchoolWide === true) return allIds
  const valid = new Set(allIds)
  return [...new Set((menu.gradeIds || []).filter((id) => valid.has(id)))]
}

/**
 * Chọn sẵn khối áp dụng phù hợp nhất khi mở màn Tạo/Chỉnh sửa thực đơn từ cảnh báo hoặc link:
 * ưu tiên tham số truyền trực tiếp -> menuId -> khối thiếu (mode=create) -> thực đơn cần sửa/nháp.
 */
export function resolveInitialAuthoringGrades({
  availableMenus = [],
  gradeOptions = [],
  requestedMenuId = "",
  requestedGradeIds = [],
  requestedMode = "",
} = {}) {
  if (!gradeOptions.length) {
    return { gradeIds: [], matchedMenu: null }
  }

  const validSet = new Set(gradeOptions.map((grade) => grade.id))
  const explicitGrades = [...new Set((requestedGradeIds || []).filter((id) => validSet.has(id)))]
  if (explicitGrades.length) {
    const matchedMenu =
      (requestedMenuId && availableMenus.find((menu) => menu.id === requestedMenuId)) ||
      availableMenus.find((menu) => explicitGrades.some((id) => menuAppliesToGrade(menu, id))) ||
      null
    return { gradeIds: explicitGrades, matchedMenu }
  }

  if (requestedMenuId) {
    const byId = availableMenus.find((menu) => menu.id === requestedMenuId)
    if (byId) {
      const gradeIds = gradesForMenuScope(byId, gradeOptions)
      if (gradeIds.length) return { gradeIds, matchedMenu: byId }
    }
  }

  const uncoveredGradeIds = gradeOptions
    .filter((grade) => !availableMenus.some((menu) => menuAppliesToGrade(menu, grade.id)))
    .map((grade) => grade.id)

  const rankedMenus = [...availableMenus].sort(
    (a, b) => (STATUS_PRIORITY[a.status] ?? 99) - (STATUS_PRIORITY[b.status] ?? 99),
  )
  const unfinishedMenu = rankedMenus.find((menu) =>
    ["REVISION_REQUIRED", "REVISION_REQUESTED", "DRAFT"].includes(menu.status),
  )
  const pendingMenu = rankedMenus.find((menu) => menu.status === "PENDING_APPROVAL")

  if (requestedMode === "create") {
    if (uncoveredGradeIds.length) return { gradeIds: uncoveredGradeIds, matchedMenu: null }
    if (unfinishedMenu) {
      return { gradeIds: gradesForMenuScope(unfinishedMenu, gradeOptions), matchedMenu: unfinishedMenu }
    }
  }

  if (requestedMode === "complete" || requestedMode === "edit") {
    const preferred = unfinishedMenu || (requestedMode === "edit" ? pendingMenu : null) || rankedMenus[0]
    if (preferred) {
      return { gradeIds: gradesForMenuScope(preferred, gradeOptions), matchedMenu: preferred }
    }
    if (uncoveredGradeIds.length) return { gradeIds: uncoveredGradeIds, matchedMenu: null }
  }

  // Mặc định (vào trực tiếp trang tạo thực đơn cho một tuần):
  // nếu đã có thực đơn cần hoàn thành/chỉnh sửa thì mở sẵn để tiếp tục; ngược lại chọn các khối chưa có thực đơn.
  if (unfinishedMenu) {
    return { gradeIds: gradesForMenuScope(unfinishedMenu, gradeOptions), matchedMenu: unfinishedMenu }
  }
  if (uncoveredGradeIds.length) {
    return { gradeIds: uncoveredGradeIds, matchedMenu: null }
  }
  if (rankedMenus[0]) {
    return { gradeIds: gradesForMenuScope(rankedMenus[0], gradeOptions), matchedMenu: rankedMenus[0] }
  }
  return { gradeIds: [], matchedMenu: null }
}
