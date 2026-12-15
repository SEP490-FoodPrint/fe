/**
 * Hàm thuần cho trang "Quyết định chế tài" của nhà cung cấp (v2.1 E23, chỉ đọc).
 * Dữ liệu không có mã phiếu sự cố, người đề nghị hay người duyệt.
 */

export const DECISION_STATUS_FILTER = {
  ACTIVE: "ACTIVE",
  LIFTED: "LIFTED",
}

export const DECISION_STATUS_FILTER_OPTIONS = [
  { value: DECISION_STATUS_FILTER.ACTIVE, label: "Đang hiệu lực" },
  { value: DECISION_STATUS_FILTER.LIFTED, label: "Đã gỡ" },
]

const ACTION_TYPE_META = {
  SUSPEND_SOURCE: {
    label: "Đình chỉ nguồn cung",
    blocked: "Không nhận đơn, lập phiếu giao, nhập lô hay nấu mẻ từ nguồn cung này.",
  },
  PAUSE_INTAKE: {
    label: "Tạm dừng nhận đơn",
    blocked: "Không nhận đơn đặt hàng mới từ các trường.",
  },
  LOCK_ACCOUNT: {
    label: "Khóa tài khoản",
    blocked: "Tài khoản nhà cung cấp không đăng nhập và thao tác được.",
  },
}

const TARGET_TYPE_LABELS = {
  SUPPLIER: "Nhà cung cấp",
  SOURCE_FACILITY: "Nguồn cung",
}

const STATUS_META = {
  ACTIVE: { label: "Đang hiệu lực", tone: "danger" },
  LIFTED: { label: "Đã gỡ", tone: "muted" },
}

export function getDecisionActionMeta(actionType) {
  return ACTION_TYPE_META[actionType] || { label: actionType || "Quyết định khác", blocked: "" }
}

export function getDecisionStatusMeta(status) {
  return STATUS_META[status] || { label: status || "Không rõ", tone: "muted" }
}

export function getTargetTypeLabel(type) {
  return TARGET_TYPE_LABELS[type] || "Đối tượng"
}

/** "Tên (mã cơ sở)" cho nguồn cung; tên nhà cung cấp cho đích là nhà cung cấp. */
export function formatDecisionTarget(target) {
  if (!target) return "—"
  const name = typeof target.name === "string" && target.name.trim() ? target.name.trim() : "—"
  const code =
    target.type === "SOURCE_FACILITY" && typeof target.facilityCode === "string"
      ? target.facilityCode.trim()
      : ""
  return code ? `${name} (${code})` : name
}

/** Bộ lọc trạng thái hợp lệ; giá trị lạ về mặc định "Đang hiệu lực". */
export function normalizeStatusFilter(value) {
  return value === DECISION_STATUS_FILTER.LIFTED
    ? DECISION_STATUS_FILTER.LIFTED
    : DECISION_STATUS_FILTER.ACTIVE
}
