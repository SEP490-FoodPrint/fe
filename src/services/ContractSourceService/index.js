import http from "src/services/01_axios"
import { extractApiError } from "src/services/FoodSafetyIncidentService"

const REQUESTS_BASE = "/contract-source-requests"
const CONTRACTS_BASE = "/supplier-contracts"

export const CONTRACT_SOURCE_ORIGIN = {
  CONTRACT_CREATION: "CONTRACT_CREATION",
  SCHOOL_ADDED: "SCHOOL_ADDED",
  SUPPLIER_REQUEST: "SUPPLIER_REQUEST",
}

export const CONTRACT_SOURCE_ORIGIN_META = {
  [CONTRACT_SOURCE_ORIGIN.CONTRACT_CREATION]: {
    label: "Lúc lập hợp đồng",
    tone: "info",
  },
  [CONTRACT_SOURCE_ORIGIN.SCHOOL_ADDED]: {
    label: "BGH bổ sung",
    tone: "success",
  },
  [CONTRACT_SOURCE_ORIGIN.SUPPLIER_REQUEST]: {
    label: "NCC đề xuất",
    tone: "warning",
  },
}

export const CONTRACT_SOURCE_REQUEST_STATUS = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  CANCELLED: "CANCELLED",
}

export const CONTRACT_SOURCE_REQUEST_STATUS_META = {
  [CONTRACT_SOURCE_REQUEST_STATUS.PENDING]: {
    label: "Chờ BGH duyệt",
    tone: "warning",
  },
  [CONTRACT_SOURCE_REQUEST_STATUS.APPROVED]: {
    label: "Đã duyệt",
    tone: "success",
  },
  [CONTRACT_SOURCE_REQUEST_STATUS.REJECTED]: {
    label: "Đã từ chối",
    tone: "danger",
  },
  [CONTRACT_SOURCE_REQUEST_STATUS.CANCELLED]: {
    label: "NCC đã hủy",
    tone: "muted",
  },
}

export const CONTRACT_SOURCE_REQUEST_STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  {
    value: CONTRACT_SOURCE_REQUEST_STATUS.PENDING,
    label: CONTRACT_SOURCE_REQUEST_STATUS_META.PENDING.label,
  },
  {
    value: CONTRACT_SOURCE_REQUEST_STATUS.APPROVED,
    label: CONTRACT_SOURCE_REQUEST_STATUS_META.APPROVED.label,
  },
  {
    value: CONTRACT_SOURCE_REQUEST_STATUS.REJECTED,
    label: CONTRACT_SOURCE_REQUEST_STATUS_META.REJECTED.label,
  },
  {
    value: CONTRACT_SOURCE_REQUEST_STATUS.CANCELLED,
    label: CONTRACT_SOURCE_REQUEST_STATUS_META.CANCELLED.label,
  },
]

export function getSourceOriginMeta(origin) {
  return (
    CONTRACT_SOURCE_ORIGIN_META[origin] || {
      label: origin || "Đã duyệt",
      tone: "muted",
    }
  )
}

export function getSourceRequestStatusMeta(status) {
  return (
    CONTRACT_SOURCE_REQUEST_STATUS_META[status] || {
      label: status || "Không xác định",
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

export async function listRequests(
  { page = 1, limit = 20, status = "", contractId = "", search = "" } = {},
  signal,
) {
  const params = clampPagination(page, limit)
  if (status) params.status = status
  if (contractId) params.contractId = contractId
  if (search) params.search = search

  const response = await http.get(REQUESTS_BASE, {
    params,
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
      page: Number(rawPagination.page) || params.page,
      limit: Number(rawPagination.limit) || params.limit,
      hasNext: Boolean(rawPagination.hasNext),
    },
  }
}

export async function createRequest({ contractId, ingredientId, sourceFacilityId, note = "" }) {
  const body = {
    contractId,
    ingredientId,
    sourceFacilityId,
  }
  const trimmedNote = String(note ?? "").trim()
  if (trimmedNote) body.note = trimmedNote

  const response = await http.post(REQUESTS_BASE, body, { notifyOnError: false })
  return response?.data ?? response
}

export async function approveRequest(id, { decisionNote = "", note = "" } = {}) {
  const trimmed = String(decisionNote || note || "").trim()
  const body = trimmed ? { decisionNote: trimmed } : {}
  const response = await http.post(
    `${REQUESTS_BASE}/${encodeURIComponent(id)}/approve`,
    body,
    { notifyOnError: false },
  )
  return response?.data ?? response
}

export async function rejectRequest(id, { decisionNote = "", note = "" } = {}) {
  const trimmed = String(decisionNote || note || "").trim()
  const response = await http.post(
    `${REQUESTS_BASE}/${encodeURIComponent(id)}/reject`,
    { decisionNote: trimmed },
    { notifyOnError: false },
  )
  return response?.data ?? response
}

export async function cancelRequest(id) {
  const response = await http.post(
    `${REQUESTS_BASE}/${encodeURIComponent(id)}/cancel`,
    {},
    { notifyOnError: false },
  )
  return response?.data ?? response
}

export async function addContractItemSource(contractId, ingredientId, sourceFacilityId) {
  const response = await http.post(
    `${CONTRACTS_BASE}/${encodeURIComponent(contractId)}/items/${encodeURIComponent(ingredientId)}/sources`,
    { sourceFacilityId },
    { notifyOnError: false },
  )
  return response?.data ?? response
}

export async function removeContractItemSource(contractId, ingredientId, sourceFacilityId) {
  const response = await http.delete(
    `${CONTRACTS_BASE}/${encodeURIComponent(contractId)}/items/${encodeURIComponent(ingredientId)}/sources/${encodeURIComponent(sourceFacilityId)}`,
    { notifyOnError: false },
  )
  return response?.data ?? response
}

const ContractSourceService = {
  listRequests,
  createRequest,
  approveRequest,
  rejectRequest,
  cancelRequest,
  addContractItemSource,
  removeContractItemSource,
}

export default ContractSourceService
