import http from "src/services/01_axios"
import { buildEvidenceBody, evidenceRequestConfig } from "src/components/EvidenceFiles/evidenceFiles"

const INCIDENTS_BASE = "/food-safety-incidents"
const REPORTS_BASE = "/food-safety-reports"
const SCHOOL_ALERTS_BASE = "/incident-school-alerts"

// payload.files (tùy chọn): có file thì gửi multipart, không thì JSON như cũ.
function postEvidence(url, { files, ...fields } = {}) {
  const body = buildEvidenceBody(fields, files)
  return http.post(url, body, evidenceRequestConfig(body, { notifyOnError: false }))
}

export const INCIDENT_STATUS = {
  PENDING_SCHOOL_REVIEW: "PENDING_SCHOOL_REVIEW",
  SUBMITTED_TO_AUTHORITY: "SUBMITTED_TO_AUTHORITY",
  AUTHORITY_ACKNOWLEDGED: "AUTHORITY_ACKNOWLEDGED",
  UNDER_INSPECTION: "UNDER_INSPECTION",
  INSPECTION_COMPLETED: "INSPECTION_COMPLETED",
  CLOSED: "CLOSED",
  CANCELLED_BY_SCHOOL: "CANCELLED_BY_SCHOOL",
}

// D7: Nhãn trạng thái chuẩn hóa nêu rõ bên thực hiện & bước kế tiếp.
export const INCIDENT_STATUS_META = {
  [INCIDENT_STATUS.PENDING_SCHOOL_REVIEW]: {
    label: "Chờ nhà trường xác minh",
    shortLabel: "Chờ trường xác minh",
    nextActor: "BGH",
    tone: "warning",
  },
  [INCIDENT_STATUS.SUBMITTED_TO_AUTHORITY]: {
    label: "Nhà trường đã chuyển, chờ ATTP tiếp nhận",
    shortLabel: "Chờ ATTP tiếp nhận",
    nextActor: "Cán bộ ATTP",
    tone: "info",
  },
  [INCIDENT_STATUS.AUTHORITY_ACKNOWLEDGED]: {
    label: "ATTP đã tiếp nhận",
    shortLabel: "ATTP đã tiếp nhận",
    nextActor: "Cán bộ ATTP",
    tone: "info",
  },
  [INCIDENT_STATUS.UNDER_INSPECTION]: {
    label: "ATTP đang kiểm tra",
    shortLabel: "ATTP đang kiểm tra",
    nextActor: "Cán bộ ATTP",
    tone: "warning",
  },
  [INCIDENT_STATUS.INSPECTION_COMPLETED]: {
    label: "ATTP đã có kết quả kiểm tra",
    shortLabel: "Đã có kết quả",
    nextActor: "Cán bộ ATTP",
    tone: "success",
  },
  [INCIDENT_STATUS.CLOSED]: {
    label: "ATTP đã đóng phiếu",
    shortLabel: "Đã đóng phiếu",
    nextActor: "",
    tone: "muted",
  },
  [INCIDENT_STATUS.CANCELLED_BY_SCHOOL]: {
    label: "Nhà trường đã hủy",
    shortLabel: "Nhà trường đã hủy",
    nextActor: "",
    tone: "danger",
  },
}

export const ACTOR_ORG_TYPE_LABELS = {
  SCHOOL: "Nhà trường",
  AUTHORITY: "Cơ quan ATTP",
  SYSTEM: "Quản trị hệ thống",
  SUPPLIER: "Nhà cung cấp",
}

export const INCIDENT_STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  {
    value: INCIDENT_STATUS.PENDING_SCHOOL_REVIEW,
    label: INCIDENT_STATUS_META.PENDING_SCHOOL_REVIEW.label,
  },
  {
    value: INCIDENT_STATUS.SUBMITTED_TO_AUTHORITY,
    label: INCIDENT_STATUS_META.SUBMITTED_TO_AUTHORITY.label,
  },
  {
    value: INCIDENT_STATUS.AUTHORITY_ACKNOWLEDGED,
    label: INCIDENT_STATUS_META.AUTHORITY_ACKNOWLEDGED.label,
  },
  {
    value: INCIDENT_STATUS.UNDER_INSPECTION,
    label: INCIDENT_STATUS_META.UNDER_INSPECTION.label,
  },
  {
    value: INCIDENT_STATUS.INSPECTION_COMPLETED,
    label: INCIDENT_STATUS_META.INSPECTION_COMPLETED.label,
  },
  {
    value: INCIDENT_STATUS.CLOSED,
    label: INCIDENT_STATUS_META.CLOSED.label,
  },
  {
    value: INCIDENT_STATUS.CANCELLED_BY_SCHOOL,
    label: INCIDENT_STATUS_META.CANCELLED_BY_SCHOOL.label,
  },
]

export const INCIDENT_SOURCE = {
  PARENT_REPORT: "PARENT_REPORT",
  TEACHER_REPORT: "TEACHER_REPORT",
  SCHOOL_DIRECT: "SCHOOL_DIRECT",
  LEGACY_IMPORT: "LEGACY_IMPORT",
}

export const INCIDENT_SOURCE_LABELS = {
  [INCIDENT_SOURCE.PARENT_REPORT]: "Phụ huynh báo cáo",
  [INCIDENT_SOURCE.TEACHER_REPORT]: "GVCN báo cáo",
  [INCIDENT_SOURCE.SCHOOL_DIRECT]: "Trường lập trực tiếp",
  [INCIDENT_SOURCE.LEGACY_IMPORT]: "Dữ liệu chuyển đổi",
}

export const PRELIMINARY_ASSESSMENT = {
  SCHOOL_MEAL_SUSPECTED: "SCHOOL_MEAL_SUSPECTED",
  OUTSIDE_MEAL: "OUTSIDE_MEAL",
  UNDETERMINED: "UNDETERMINED",
}

export const PRELIMINARY_ASSESSMENT_LABELS = {
  [PRELIMINARY_ASSESSMENT.SCHOOL_MEAL_SUSPECTED]:
    "Nghi ngờ liên quan bữa ăn tại trường",
  [PRELIMINARY_ASSESSMENT.OUTSIDE_MEAL]: "Nghi ngờ từ nguồn ăn bên ngoài trường",
  [PRELIMINARY_ASSESSMENT.UNDETERMINED]: "Chưa xác định nguyên nhân sơ bộ",
}

export const PRELIMINARY_ASSESSMENT_OPTIONS = Object.entries(
  PRELIMINARY_ASSESSMENT_LABELS,
).map(([value, label]) => ({ value, label }))

export const CANCELLATION_REASON = {
  DUPLICATE_REPORT: "DUPLICATE_REPORT",
  DATA_ENTRY_ERROR: "DATA_ENTRY_ERROR",
}

export const CANCELLATION_REASON_LABELS = {
  [CANCELLATION_REASON.DUPLICATE_REPORT]: "Báo cáo trùng lặp",
  [CANCELLATION_REASON.DATA_ENTRY_ERROR]: "Nhập nhầm thông tin",
}

export const CANCELLATION_REASON_OPTIONS = Object.entries(
  CANCELLATION_REASON_LABELS,
).map(([value, label]) => ({ value, label }))

export const SNAPSHOT_COMPLETENESS = {
  COMPLETE: "COMPLETE",
  PARTIAL: "PARTIAL",
  MISSING: "MISSING",
}

export const SNAPSHOT_COMPLETENESS_META = {
  [SNAPSHOT_COMPLETENESS.COMPLETE]: {
    label: "Đủ truy xuất",
    tone: "success",
  },
  [SNAPSHOT_COMPLETENESS.PARTIAL]: {
    label: "Một phần",
    tone: "warning",
  },
  [SNAPSHOT_COMPLETENESS.MISSING]: {
    label: "Thiếu dữ liệu",
    tone: "danger",
  },
}

export const MISSING_REASON_LABELS = {
  NO_ALLOCATIONS: "Chưa gắn suất ăn nào vào hồ sơ báo cáo ngộ độc",
  ALLOCATION_WITHOUT_COOKING_BATCH:
    "Suất ăn chưa liên kết với mẻ nấu tương ứng",
  COOKING_BATCH_DISH_WITHOUT_LOTS:
    "Món ăn trong mẻ nấu thiếu thông tin lô nguyên liệu sử dụng",
  COOKING_BATCH_DISH_WITHOUT_RETAINED_SAMPLE:
    "Món ăn trong mẻ nấu chưa ghi nhận mẫu lưu thực phẩm",
}

export const OVERALL_CONCLUSION = {
  SUPPLIER_AT_FAULT: "SUPPLIER_AT_FAULT",
  SCHOOL_AT_FAULT: "SCHOOL_AT_FAULT",
  MIXED_FAULT: "MIXED_FAULT",
  NOT_FOOD_RELATED: "NOT_FOOD_RELATED",
  INCONCLUSIVE: "INCONCLUSIVE",
}

export const OVERALL_CONCLUSION_LABELS = {
  [OVERALL_CONCLUSION.SUPPLIER_AT_FAULT]: "Lỗi thuộc về nhà cung cấp",
  [OVERALL_CONCLUSION.SCHOOL_AT_FAULT]: "Lỗi thuộc về nhà trường",
  [OVERALL_CONCLUSION.MIXED_FAULT]: "Lỗi từ cả nhà cung cấp và nhà trường",
  [OVERALL_CONCLUSION.NOT_FOOD_RELATED]: "Không liên quan đến thực phẩm",
  [OVERALL_CONCLUSION.INCONCLUSIVE]: "Chưa đủ căn cứ kết luận",
}

export const OVERALL_CONCLUSION_OPTIONS = Object.entries(
  OVERALL_CONCLUSION_LABELS,
).map(([value, label]) => ({ value, label }))

export const SUPPLIER_FINDING = {
  AT_FAULT: "AT_FAULT",
  CLEARED: "CLEARED",
  INCONCLUSIVE: "INCONCLUSIVE",
}

export const SUPPLIER_FINDING_META = {
  [SUPPLIER_FINDING.AT_FAULT]: {
    label: "Có vi phạm",
    tone: "danger",
  },
  [SUPPLIER_FINDING.CLEARED]: {
    label: "Không vi phạm",
    tone: "success",
  },
  [SUPPLIER_FINDING.INCONCLUSIVE]: {
    label: "Chưa đủ căn cứ",
    tone: "warning",
  },
}

export const SUPPLIER_FINDING_OPTIONS = Object.entries(
  SUPPLIER_FINDING_META,
).map(([value, meta]) => ({ value, label: meta.label }))

export const FORWARDING_STATUS_META = {
  PENDING: { label: "Chờ gửi", tone: "warning" },
  SENT: { label: "Đã gửi", tone: "info" },
  FAILED: { label: "Gửi lỗi", tone: "danger" },
}

export const INSPECTION_STATUS_META = {
  PLANNED: { label: "Chưa có kết quả", tone: "info" },
  COMPLETED: { label: "Có kết quả", tone: "success" },
}

export const CULPRIT_NODE_TYPE = {
  INGREDIENT_LOT: "INGREDIENT_LOT",
  SUPPLIER: "SUPPLIER",
  SOURCE_FACILITY: "SOURCE_FACILITY",
}

export const CULPRIT_NODE_TYPE_META = {
  [CULPRIT_NODE_TYPE.INGREDIENT_LOT]: {
    label: "Lô nguyên liệu",
    shortLabel: "Lô NL",
    tone: "danger",
  },
  [CULPRIT_NODE_TYPE.SUPPLIER]: {
    label: "Nhà cung cấp",
    shortLabel: "NCC",
    tone: "danger",
  },
  [CULPRIT_NODE_TYPE.SOURCE_FACILITY]: {
    label: "Nguồn cung",
    shortLabel: "Nguồn cung",
    tone: "danger",
  },
}

// v2.1 (E10): tầng Mẫu lưu nằm giữa Mẻ nấu và Lô nguyên liệu.
export const TRACE_NODE_TYPE_META = {
  CLASS: { label: "Lớp học", level: 0 },
  MEAL: { label: "Bữa ăn", level: 1 },
  DISH: { label: "Món ăn", level: 2 },
  COOKING_BATCH: { label: "Mẻ nấu", level: 3 },
  RETAINED_SAMPLE: { label: "Mẫu lưu", level: 4 },
  INGREDIENT_LOT: { label: "Lô nguyên liệu", level: 5 },
  SUPPLIER: { label: "Nhà cung cấp", level: 6 },
  SOURCE_FACILITY: { label: "Nguồn cung", level: 7 },
}

export const RELATED_SCHOOL_MATCH_LEVEL = {
  SAME_LOT: "SAME_LOT",
  SAME_SOURCE_SAME_DAY: "SAME_SOURCE_SAME_DAY",
  SAME_SUPPLIER_SAME_DAY: "SAME_SUPPLIER_SAME_DAY",
}

export const RELATED_SCHOOL_MATCH_META = {
  [RELATED_SCHOOL_MATCH_LEVEL.SAME_LOT]: {
    label: "Cùng lô nguyên liệu",
    shortLabel: "Cùng lô",
    tone: "danger",
    priority: 1,
  },
  [RELATED_SCHOOL_MATCH_LEVEL.SAME_SOURCE_SAME_DAY]: {
    label: "Cùng nguồn cung trong ngày",
    shortLabel: "Cùng nguồn trong ngày",
    tone: "warning",
    priority: 2,
  },
  [RELATED_SCHOOL_MATCH_LEVEL.SAME_SUPPLIER_SAME_DAY]: {
    label: "Cùng nhà cung cấp trong ngày",
    shortLabel: "Cùng NCC trong ngày",
    tone: "info",
    priority: 3,
  },
}

export function getIncidentStatusMeta(status) {
  return (
    INCIDENT_STATUS_META[status] || {
      label: status || "Không xác định",
      shortLabel: status || "Không xác định",
      nextActor: "",
      tone: "muted",
    }
  )
}

export function getRelatedSchoolMatchMeta(level) {
  return (
    RELATED_SCHOOL_MATCH_META[level] || {
      label: level || "Liên đới",
      shortLabel: level || "Liên đới",
      tone: "muted",
      priority: 99,
    }
  )
}

export function getCulpritTypeMeta(nodeType) {
  return (
    CULPRIT_NODE_TYPE_META[nodeType] || {
      label: nodeType || "Đối tượng",
      shortLabel: nodeType || "Đối tượng",
      tone: "danger",
    }
  )
}

export function getCompletenessMeta(completeness) {
  return (
    SNAPSHOT_COMPLETENESS_META[completeness] || {
      label: completeness || "Không xác định",
      tone: "muted",
    }
  )
}

export function getSupplierFindingMeta(finding) {
  return (
    SUPPLIER_FINDING_META[finding] || {
      label: finding || "Không xác định",
      tone: "muted",
    }
  )
}

export function getForwardingStatusMeta(status) {
  return (
    FORWARDING_STATUS_META[status] || {
      label: status || "Không xác định",
      tone: "muted",
    }
  )
}

export function getInspectionStatusMeta(status) {
  return (
    INSPECTION_STATUS_META[status] || {
      label: status || "Không xác định",
      tone: "muted",
    }
  )
}

export function formatCode(code, fallback = "—") {
  const trimmed = typeof code === "string" ? code.trim() : ""
  return trimmed || fallback
}

export function formatDateTimeVi(value, fallback = "—") {
  if (!value) return fallback
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return fallback
  const dd = String(date.getDate()).padStart(2, "0")
  const mm = String(date.getMonth() + 1).padStart(2, "0")
  const yyyy = date.getFullYear()
  const hh = String(date.getHours()).padStart(2, "0")
  const min = String(date.getMinutes()).padStart(2, "0")
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`
}

export function formatDateVi(value, fallback = "—") {
  if (!value) return fallback
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return fallback
  const dd = String(date.getDate()).padStart(2, "0")
  const mm = String(date.getMonth() + 1).padStart(2, "0")
  const yyyy = date.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}

/**
 * Convert a `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm` or `YYYY-MM-DDTHH:mm:ss`)
 * into an ISO 8601 string WITH explicit local timezone offset (e.g. `2026-11-25T08:00:00+07:00`).
 */
export function toIsoWithTimezone(datetimeLocalValue) {
  if (!datetimeLocalValue) return undefined
  const raw = String(datetimeLocalValue).trim()
  if (!raw) return undefined
  if (/(Z|[+-]\d{2}:\d{2})$/i.test(raw)) return raw

  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return undefined

  const pad = n => String(n).padStart(2, "0")
  const yyyy = parsed.getFullYear()
  const mm = pad(parsed.getMonth() + 1)
  const dd = pad(parsed.getDate())
  const hh = pad(parsed.getHours())
  const min = pad(parsed.getMinutes())
  const sec = pad(parsed.getSeconds())

  const offsetMinutes = -parsed.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? "+" : "-"
  const absMinutes = Math.abs(offsetMinutes)
  const offH = pad(Math.floor(absMinutes / 60))
  const offM = pad(absMinutes % 60)

  return `${yyyy}-${mm}-${dd}T${hh}:${min}:${sec}${sign}${offH}:${offM}`
}

export function getDefaultDatetimeLocalValue(date = new Date()) {
  const pad = n => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function extractApiError(
  error,
  fallbackMessage = "Đã xảy ra lỗi. Vui lòng thử lại.",
) {
  const status = error?.response?.status
  const apiData = error?.response?.data
  const code = apiData?.error?.code || null
  const message =
    (apiData && typeof apiData === "object" ? apiData.message : null) ||
    error?.message ||
    fallbackMessage

  const fields = {}
  const structuredFields = apiData?.error?.fields
  if (Array.isArray(structuredFields)) {
    structuredFields.forEach(item => {
      const key =
        item?.field ||
        (Array.isArray(item?.path) ? item.path.join(".") : item?.path) ||
        ""
      if (key && item?.message && !fields[key]) {
        fields[key] = item.message
      }
    })
  }

  return { status, code, message, fields }
}

/** Lỗi file từ BE (trường `files`, `files.0.mimeType`… hoặc 413 quá dung lượng). */
export function getFilesError(parsed) {
  if (!parsed) return ""
  if (parsed.status === 413) return parsed.message
  const key = Object.keys(parsed.fields || {}).find(
    item => item === "files" || item.startsWith("files."),
  )
  return key ? parsed.fields[key] : ""
}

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

function normalizeListResponse(response, fallbackPage = 1, fallbackLimit = 20) {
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
      page: Number(rawPagination.page) || fallbackPage,
      limit: Number(rawPagination.limit) || fallbackLimit,
      hasNext: Boolean(rawPagination.hasNext),
    },
  }
}

export async function listIncidents(
  { page = 1, limit = 20, status = "" } = {},
  signal,
) {
  const query = clampPagination(page, limit)
  if (status) query.status = status
  const response = await http.get(INCIDENTS_BASE, {
    params: query,
    signal,
    notifyOnError: false,
  })
  return normalizeListResponse(response, query.page, query.limit)
}

export async function getIncidentDetail(id, signal) {
  const response = await http.get(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}`,
    {
      signal,
      notifyOnError: false,
    },
  )
  return response?.data ?? response
}

/**
 * GĐ1 (FR-102): Truy vấn các bữa đã phân bổ (DISTRIBUTED/FINALIZED) cho các lớp
 * trong cửa sổ 24 giờ trước `occurredAt`.
 */
export async function getMealOptions({ classIds = [], occurredAt = "" } = {}, signal) {
  const normalizedIds = (Array.isArray(classIds) ? classIds : [classIds])
    .map(id => String(id || "").trim())
    .filter(Boolean)
  if (normalizedIds.length === 0 || !occurredAt) {
    return { items: [], windowStart: null, windowEnd: null }
  }
  const response = await http.get(`${INCIDENTS_BASE}/meal-options`, {
    params: {
      classIds: normalizedIds.join(","),
      occurredAt,
    },
    signal,
    notifyOnError: false,
  })
  const payload = response?.data ?? response ?? {}
  const items = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray(payload)
      ? payload
      : []
  return {
    items,
    windowStart: payload.windowStart || null,
    windowEnd: payload.windowEnd || null,
  }
}

export async function reportIncident(payload) {
  const response = await postEvidence(INCIDENTS_BASE, payload)
  return response?.data ?? response
}

export async function reportDirectIncident(payload) {
  const response = await postEvidence(`${INCIDENTS_BASE}/direct`, payload)
  return response?.data ?? response
}

/** GĐ1 (D6 / FR-104): Chuyển tiếp pure JSON — bỏ tải file đính kèm. */
export async function forwardIncident(id, { preliminaryAssessment, preliminaryNote } = {}) {
  const body = { preliminaryAssessment }
  if (preliminaryNote && String(preliminaryNote).trim()) {
    body.preliminaryNote = String(preliminaryNote).trim()
  }
  const response = await http.post(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/forward`,
    body,
    { notifyOnError: false },
  )
  return response?.data ?? response
}

export async function cancelIncident(id, payload) {
  const response = await http.post(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/cancel`,
    payload,
    { notifyOnError: false },
  )
  return response?.data ?? response
}

export async function getTraceSnapshot(id, version, signal) {
  const response = await http.get(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/trace-snapshots/${encodeURIComponent(version)}`,
    { signal, notifyOnError: false },
  )
  return response?.data ?? response
}

/** Cây truy xuất từ snapshot mới nhất (v2.1 có thêm tầng mẫu lưu, tô đỏ theo đường đi). */
export async function getTraceTree(id, signal) {
  const response = await http.get(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/trace-tree`,
    { signal, notifyOnError: false },
  )
  return response?.data ?? response
}

/**
 * v2.1 (E1–E6): Cán bộ ATTP lấy danh sách món trong mẻ nấu theo từng bữa để xác nhận mẫu lưu,
 * kèm xác nhận đã ghi (nếu có) và cờ `editable`.
 */
export async function getSampleAssessmentOptions(id, signal) {
  const response = await http.get(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/sample-assessment-options`,
    { signal, notifyOnError: false },
  )
  return response?.data ?? response
}

/**
 * v2.1 (E13): Sửa toàn bộ xác nhận mẫu lưu khi phiếu đã có kết quả (chưa đóng).
 * Trả về cùng dạng với `getSampleAssessmentOptions`.
 */
export async function updateSampleAssessments(
  id,
  { sampleAssessments = [], mealAssessments = [] } = {},
) {
  const response = await http.put(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/sample-assessments`,
    { sampleAssessments, mealAssessments },
    { notifyOnError: false },
  )
  return response?.data ?? response
}

/** v2.1 (E16–E19): Phần truy xuất thực phẩm ở trang chi tiết (cùng quyền xem với cây). */
export async function getFoodTrace(id, signal) {
  const response = await http.get(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/food-trace`,
    { signal, notifyOnError: false },
  )
  return response?.data ?? response
}

/**
 * GĐ2 (FR-208): Danh sách trường liên đới 3 mức (chỉ ATTP).
 * v2.1 (E15): mỗi trường có `linkedToIssue`; backend đã xếp các trường liên quan lô có vấn đề lên đầu.
 */
export async function getRelatedSchools(id, signal) {
  const response = await http.get(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/related-schools`,
    { signal, notifyOnError: false },
  )
  const payload = response?.data ?? response ?? {}
  return {
    items: Array.isArray(payload.items)
      ? payload.items
      : Array.isArray(payload)
        ? payload
        : [],
    summary: payload.summary || null,
  }
}

/** GĐ2 (FR-209): ATTP gửi cảnh báo trường liên đới (tạo FP-SA-NNNNN + email ẩn danh). */
export async function sendSchoolAlerts(id, { schoolIds = [], message = "" } = {}) {
  const response = await http.post(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/school-alerts`,
    {
      schoolIds,
      message: String(message ?? "").trim(),
    },
    { notifyOnError: false },
  )
  return response?.data ?? response
}

/** GĐ2: Danh sách cảnh báo ATTP gửi tới nhà trường (`GET /incident-school-alerts`). */
export async function listSchoolAlerts({ page = 1, limit = 20 } = {}, signal) {
  const query = clampPagination(page, limit)
  const response = await http.get(SCHOOL_ALERTS_BASE, {
    params: query,
    signal,
    notifyOnError: false,
  })
  return normalizeListResponse(response, query.page, query.limit)
}

export async function getInspectionSuppliers(id, signal) {
  const response = await http.get(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/inspection-suppliers`,
    { signal, notifyOnError: false },
  )
  const payload = response?.data ?? response ?? {}
  return {
    source: payload.source || "SCHOOL_RELATIONSHIP",
    items: Array.isArray(payload.items) ? payload.items : [],
  }
}

export async function createInspection(id, payload) {
  const response = await http.post(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/inspections`,
    payload,
    { notifyOnError: false },
  )
  return response?.data ?? response
}

/** Sửa thành viên đoàn kiểm tra (chỉ khi hồ sơ đang kiểm tra và đoàn chưa có kết quả). */
export async function updateInspectionTeam(id, inspectionId, payload) {
  const response = await http.patch(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/inspections/${encodeURIComponent(inspectionId)}`,
    payload,
    { notifyOnError: false },
  )
  return response?.data ?? response
}

/**
 * Ghi kết quả đoàn kiểm tra (multipart): `resultSummary`, `files` (1–5) và hai chuỗi JSON
 * `sampleAssessments`, `mealAssessments` (v2.1). Không còn `atFaultSupplierIds`/`culprits`.
 */
export async function recordInspectionResult(
  id,
  inspectionId,
  { resultSummary, files, sampleAssessments = [], mealAssessments = [] } = {},
) {
  const response = await postEvidence(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/inspections/${encodeURIComponent(inspectionId)}/result`,
    {
      resultSummary,
      sampleAssessments: JSON.stringify(sampleAssessments),
      mealAssessments: JSON.stringify(mealAssessments),
      files,
    },
  )
  return response?.data ?? response
}

export async function closeIncident(id, payload = {}) {
  const response = await http.post(
    `${INCIDENTS_BASE}/${encodeURIComponent(id)}/close`,
    payload,
    { notifyOnError: false },
  )
  return response?.data ?? response
}

export async function listReports({ page = 1, limit = 20 } = {}, signal) {
  const query = clampPagination(page, limit)
  const response = await http.get(REPORTS_BASE, {
    params: query,
    signal,
    notifyOnError: false,
  })
  return normalizeListResponse(response, query.page, query.limit)
}

export async function receiveReport(reportId) {
  const response = await http.post(
    `${REPORTS_BASE}/${encodeURIComponent(reportId)}/receive`,
    {},
    { notifyOnError: false },
  )
  return response?.data ?? response
}

function normalizeClassOptions(raw) {
  const payload = raw?.data ?? raw ?? {}
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload.classes)
      ? payload.classes
      : Array.isArray(payload.items)
        ? payload.items
        : []

  const seen = new Set()
  const normalized = []
  list.forEach(item => {
    const id = item?.id || item?.classId || ""
    const name = item?.name || item?.className || ""
    if (!id || seen.has(id)) return
    seen.add(id)
    normalized.push({
      id,
      name: name || id,
      academicYear: item?.academicYear || null,
      homeroomTeacherId:
        item?.homeroomTeacherId || item?.homeroomTeacher?.id || null,
    })
  })
  return normalized
}

export async function listSchoolClasses(
  signal,
  { preferMealOptions = false, homeroomOnly = false } = {},
) {
  const fetchFromMealOptions = async () => {
    const res = await http.get("/meal-complaints/meal-options", {
      signal,
      notifyOnError: false,
    })
    return normalizeClassOptions(res)
  }
  const fetchFromClasses = async () => {
    const res = await http.get("/classes", {
      params: { limit: 100 },
      signal,
      notifyOnError: false,
    })
    return normalizeClassOptions(res)
  }

  // GVCN: meal-options chỉ trả lớp mình chủ nhiệm; không lùi về /classes (toàn trường)
  const attempts = homeroomOnly
    ? [fetchFromMealOptions]
    : preferMealOptions
      ? [fetchFromMealOptions, fetchFromClasses]
      : [fetchFromClasses, fetchFromMealOptions]

  for (const fn of attempts) {
    try {
      const classes = await fn()
      if (classes.length > 0) return classes
    } catch (error) {
      if (error?.name === "CanceledError" || signal?.aborted) throw error
    }
  }
  return []
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value) {
  return UUID_REGEX.test(String(value ?? "").trim())
}

const FoodSafetyIncidentService = {
  listIncidents,
  getIncidentDetail,
  getMealOptions,
  reportIncident,
  reportDirectIncident,
  forwardIncident,
  cancelIncident,
  getTraceSnapshot,
  getTraceTree,
  getSampleAssessmentOptions,
  updateSampleAssessments,
  getFoodTrace,
  getRelatedSchools,
  sendSchoolAlerts,
  listSchoolAlerts,
  getInspectionSuppliers,
  createInspection,
  updateInspectionTeam,
  recordInspectionResult,
  closeIncident,
  listReports,
  receiveReport,
  listSchoolClasses,
}

export default FoodSafetyIncidentService
