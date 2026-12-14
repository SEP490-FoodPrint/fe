import http from "src/services/01_axios"
import { extractApiError } from "src/services/FoodSafetyIncidentService"

const ACTIONS_BASE = "/supplier-enforcement-actions"
const INCIDENTS_BASE = "/food-safety-incidents"

export const ENFORCEMENT_ACTION_TYPE = {
  SUSPEND_SOURCE: "SUSPEND_SOURCE",
  RESTORE_SOURCE: "RESTORE_SOURCE",
  PAUSE_INTAKE: "PAUSE_INTAKE",
  LOCK_ACCOUNT: "LOCK_ACCOUNT",
  RESTORE: "RESTORE",
}

// GĐ3 (D14): 3 nấc chế tài rõ ràng
export const ENFORCEMENT_ACTION_TYPE_META = {
  [ENFORCEMENT_ACTION_TYPE.SUSPEND_SOURCE]: {
    tier: 1,
    tierLabel: "Nấc 1",
    label: "Đình chỉ nguồn cung — Hiệu lực ngay",
    shortLabel: "Đình chỉ nguồn cung",
    tone: "danger",
    immediate: true,
    targetType: "SOURCE_FACILITY",
    description:
      "Cán bộ ATTP quyết định có hiệu lực ngay toàn hệ thống: chặn nhận đơn tuần, lập phiếu giao, nhập lô và nấu mẻ từ nguồn cung này.",
  },
  [ENFORCEMENT_ACTION_TYPE.RESTORE_SOURCE]: {
    tier: 1,
    tierLabel: "Nấc 1",
    label: "Gỡ đình chỉ nguồn cung — Hiệu lực ngay",
    shortLabel: "Gỡ đình chỉ nguồn cung",
    tone: "success",
    immediate: true,
    targetType: "SOURCE_FACILITY",
    description:
      "Cán bộ thuộc đơn vị ATTP đã ra quyết định gỡ đình chỉ nguồn cung, hiệu lực ngay.",
  },
  [ENFORCEMENT_ACTION_TYPE.PAUSE_INTAKE]: {
    tier: 2,
    tierLabel: "Nấc 2",
    label: "Tạm dừng nhận đơn NCC — Chờ System Admin duyệt",
    shortLabel: "Tạm dừng nhận đơn NCC",
    tone: "warning",
    immediate: false,
    targetType: "SUPPLIER",
    description:
      "Đề nghị System Admin phê duyệt tạm dừng nhận đơn đối với nhà cung cấp đã bị đánh dấu đỏ.",
  },
  [ENFORCEMENT_ACTION_TYPE.LOCK_ACCOUNT]: {
    tier: 3,
    tierLabel: "Nấc 3",
    label: "Khóa tài khoản NCC — Chờ System Admin duyệt",
    shortLabel: "Khóa tài khoản NCC",
    tone: "danger",
    immediate: false,
    targetType: "SUPPLIER",
    description:
      "Đề nghị System Admin phê duyệt ngừng nhận đơn và khóa toàn bộ tài khoản của nhà cung cấp.",
  },
  [ENFORCEMENT_ACTION_TYPE.RESTORE]: {
    tier: 2,
    tierLabel: "Nấc 2–3",
    label: "Gỡ chế tài NCC — Chờ System Admin duyệt",
    shortLabel: "Khôi phục NCC",
    tone: "success",
    immediate: false,
    targetType: "SUPPLIER",
    description:
      "Gỡ hạn chế NCC thuộc hồ sơ này (hạn chế từ hồ sơ khác vẫn được giữ nguyên).",
  },
  SOURCE_SUSPENDED: {
    tier: 1,
    tierLabel: "Nấc 1",
    label: "Đình chỉ nguồn cung",
    shortLabel: "Nguồn bị đình chỉ",
    tone: "danger",
    immediate: true,
    targetType: "SOURCE_FACILITY",
    description: "Nguồn cung đang bị ATTP đình chỉ trên toàn hệ thống.",
  },
  ACCOUNT_LOCKED: {
    tier: 3,
    tierLabel: "Nấc 3",
    label: "Khóa tài khoản NCC",
    shortLabel: "Đã khóa tài khoản",
    tone: "danger",
    immediate: false,
    targetType: "SUPPLIER",
    description: "Tài khoản nhà cung cấp đang bị khóa.",
  },
}

export const ENFORCEMENT_ACTION_TYPE_OPTIONS = [
  { value: "", label: "Tất cả loại chế tài" },
  {
    value: ENFORCEMENT_ACTION_TYPE.SUSPEND_SOURCE,
    label: ENFORCEMENT_ACTION_TYPE_META.SUSPEND_SOURCE.label,
  },
  {
    value: ENFORCEMENT_ACTION_TYPE.RESTORE_SOURCE,
    label: ENFORCEMENT_ACTION_TYPE_META.RESTORE_SOURCE.label,
  },
  {
    value: ENFORCEMENT_ACTION_TYPE.PAUSE_INTAKE,
    label: ENFORCEMENT_ACTION_TYPE_META.PAUSE_INTAKE.label,
  },
  {
    value: ENFORCEMENT_ACTION_TYPE.LOCK_ACCOUNT,
    label: ENFORCEMENT_ACTION_TYPE_META.LOCK_ACCOUNT.label,
  },
  {
    value: ENFORCEMENT_ACTION_TYPE.RESTORE,
    label: ENFORCEMENT_ACTION_TYPE_META.RESTORE.label,
  },
]

export const DECISION_STATUS = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
}

export const DECISION_STATUS_META = {
  [DECISION_STATUS.PENDING]: {
    label: "Chờ phê duyệt",
    tone: "warning",
  },
  [DECISION_STATUS.APPROVED]: {
    label: "Đã phê duyệt",
    tone: "success",
  },
  [DECISION_STATUS.REJECTED]: {
    label: "Đã từ chối",
    tone: "danger",
  },
}

export const DECISION_STATUS_OPTIONS = [
  { value: "", label: "Tất cả quyết định" },
  {
    value: DECISION_STATUS.PENDING,
    label: DECISION_STATUS_META.PENDING.label,
  },
  {
    value: DECISION_STATUS.APPROVED,
    label: DECISION_STATUS_META.APPROVED.label,
  },
  {
    value: DECISION_STATUS.REJECTED,
    label: DECISION_STATUS_META.REJECTED.label,
  },
]

export const EXECUTION_STATUS = {
  NOT_APPLIED: "NOT_APPLIED",
  APPLIED: "APPLIED",
  FAILED: "FAILED",
}

export const EXECUTION_STATUS_META = {
  [EXECUTION_STATUS.NOT_APPLIED]: {
    label: "Chưa thực thi",
    tone: "muted",
  },
  [EXECUTION_STATUS.APPLIED]: {
    label: "Đã thực thi",
    tone: "success",
  },
  [EXECUTION_STATUS.FAILED]: {
    label: "Thực thi lỗi",
    tone: "danger",
  },
}

export const EXECUTION_STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái thực thi" },
  {
    value: EXECUTION_STATUS.NOT_APPLIED,
    label: EXECUTION_STATUS_META.NOT_APPLIED.label,
  },
  {
    value: EXECUTION_STATUS.APPLIED,
    label: EXECUTION_STATUS_META.APPLIED.label,
  },
  {
    value: EXECUTION_STATUS.FAILED,
    label: EXECUTION_STATUS_META.FAILED.label,
  },
]

export const INTAKE_STATE = {
  ACTIVE: "ACTIVE",
  PAUSED: "PAUSED",
  PAUSED_FOR_FOOD_SAFETY_INSPECTION: "PAUSED_FOR_FOOD_SAFETY_INSPECTION",
}

export const INTAKE_STATE_META = {
  [INTAKE_STATE.ACTIVE]: {
    label: "Nhận đơn",
    tone: "success",
  },
  [INTAKE_STATE.PAUSED]: {
    label: "Tạm dừng",
    tone: "warning",
  },
  [INTAKE_STATE.PAUSED_FOR_FOOD_SAFETY_INSPECTION]: {
    label: "Tạm dừng kiểm tra",
    tone: "danger",
  },
}

export function getActionTypeMeta(actionType) {
  return (
    ENFORCEMENT_ACTION_TYPE_META[actionType] || {
      tier: null,
      tierLabel: "",
      label: actionType || "Không xác định",
      shortLabel: actionType || "Không xác định",
      tone: "muted",
      immediate: false,
      targetType: "SUPPLIER",
      description: "",
    }
  )
}

export function getDecisionStatusMeta(status) {
  return (
    DECISION_STATUS_META[status] || {
      label: status || "Không xác định",
      tone: "muted",
    }
  )
}

export function getExecutionStatusMeta(status) {
  return (
    EXECUTION_STATUS_META[status] || {
      label: status || "Không xác định",
      tone: "muted",
    }
  )
}

export function getIntakeStateMeta(state) {
  return (
    INTAKE_STATE_META[state] || {
      label: state || "Không xác định",
      tone: "muted",
    }
  )
}

export { extractApiError }

function clampPagination(page, limit) {
  const safePage =
    Number.isSafeInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1
  const safeLimit =
    Number.isSafeInteger(Number(limit)) &&
    Number(limit) > 0 &&
    Number(limit) <= 100
      ? Number(limit)
      : 20
  return { page: safePage, limit: safeLimit }
}

export async function requestEnforcement(incidentId, payload) {
  const response = await http.post(
    `${INCIDENTS_BASE}/${encodeURIComponent(incidentId)}/enforcement-actions`,
    payload,
    { notifyOnError: false },
  )
  return response?.data ?? response
}

export async function listActions(params = {}, signal) {
  const { page = 1, limit = 20, ...rest } = params
  const query = clampPagination(page, limit)
  const filterKeys = [
    "incidentId",
    "supplierId",
    "actionType",
    "decisionStatus",
    "executionStatus",
  ]
  filterKeys.forEach(key => {
    if (rest[key]) query[key] = rest[key]
  })

  const response = await http.get(ACTIONS_BASE, {
    params: query,
    signal,
    notifyOnError: false,
  })
  const payload = response?.data ?? response ?? {}
  const items = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray(payload)
      ? payload
      : []
  const rawPagination = payload.pagination || {}

  return {
    items,
    pagination: {
      page: Number(rawPagination.page) || query.page,
      limit: Number(rawPagination.limit) || query.limit,
      hasNext: Boolean(rawPagination.hasNext),
    },
  }
}

export const MY_DECISION_STATUS = {
  ACTIVE: "ACTIVE",
  LIFTED: "LIFTED",
}

/**
 * v2.1 (E21–E23): NCC xem quyết định chế tài áp lên chính mình hoặc nguồn cung của mình (chỉ đọc).
 * `GET /supplier-enforcement-actions/mine?status=ACTIVE|LIFTED&page=&limit=` — quyền `supplier_enforcement.view_own`.
 */
export async function listMyActions(params = {}, signal) {
  const { page = 1, limit = 20, status } = params
  const query = clampPagination(page, limit)
  if (status === MY_DECISION_STATUS.ACTIVE || status === MY_DECISION_STATUS.LIFTED) {
    query.status = status
  }

  const response = await http.get(`${ACTIONS_BASE}/mine`, {
    params: query,
    signal,
    notifyOnError: false,
  })
  const payload = response?.data ?? response ?? {}
  const items = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray(payload)
      ? payload
      : []
  const rawPagination = payload.pagination || {}

  return {
    items,
    pagination: {
      page: Number(rawPagination.page) || query.page,
      limit: Number(rawPagination.limit) || query.limit,
      hasNext: Boolean(rawPagination.hasNext),
    },
  }
}

export async function getActionDetail(actionId, signal) {
  const response = await http.get(
    `${ACTIONS_BASE}/${encodeURIComponent(actionId)}`,
    {
      signal,
      notifyOnError: false,
    },
  )
  return response?.data ?? response
}

export async function approveAction(actionId, payload = {}) {
  const body = {}
  if (payload?.note && String(payload.note).trim()) {
    body.note = String(payload.note).trim()
  }
  const response = await http.post(
    `${ACTIONS_BASE}/${encodeURIComponent(actionId)}/approve`,
    body,
    { notifyOnError: false },
  )
  return response?.data ?? response
}

export async function rejectAction(actionId, payload) {
  const response = await http.post(
    `${ACTIONS_BASE}/${encodeURIComponent(actionId)}/reject`,
    { note: String(payload?.note ?? "").trim() },
    { notifyOnError: false },
  )
  return response?.data ?? response
}

export async function retryAction(actionId) {
  const response = await http.post(
    `${ACTIONS_BASE}/${encodeURIComponent(actionId)}/retry`,
    {},
    { notifyOnError: false },
  )
  return response?.data ?? response
}

const SupplierEnforcementService = {
  requestEnforcement,
  listActions,
  listMyActions,
  getActionDetail,
  approveAction,
  rejectAction,
  retryAction,
}

export default SupplierEnforcementService
