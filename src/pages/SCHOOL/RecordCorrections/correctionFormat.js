export const STATUS_LABELS = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Đã từ chối",
  WITHDRAWN: "Đã rút",
}

export const PROOF_STATUS_LABELS = {
  PREPARED: "Đang chờ ghi lên blockchain",
  SUBMITTED: "Đang ghi lên blockchain",
  CONFIRMED: "Đã ghi lên blockchain",
  FAILED: "Ghi lên blockchain lỗi",
}

export function formatDateTime(value) {
  if (!value) return ""
  return new Date(value).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  })
}

const NON_NUMERIC_FIELDS = new Set([
  "driverPhone",
  "driverName",
  "vehiclePlate",
  "lotCode",
  "sourceFacilityId",
  "storageUnitId",
  "storageLocation",
  "reason",
])

/** Ngày dạng YYYY-MM-DD hiện thành dd/mm/yyyy; số lượng kèm đơn vị (không format SĐT thành số thập phân). */
export function formatValue(value, unit, field) {
  if (value === null || value === undefined || value === "") return "Trống"
  const raw = String(value)
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  if (day) return `${day[3]}/${day[2]}/${day[1]}`
  if (NON_NUMERIC_FIELDS.has(field) || /^-?0\d+$/.test(raw.trim())) {
    return unit ? `${raw} ${unit}` : raw
  }
  const number = Number(value)
  const text = Number.isFinite(number) ? number.toLocaleString("vi-VN", { maximumFractionDigits: 3 }) : value
  return unit ? `${text} ${unit}` : text
}

/** Một dòng tóm tắt cho hàng danh sách: ưu tiên fromDisplay/toDisplay nếu có. */
export function summarizeChange(change) {
  const lot = change.label ? change.label.split("·").pop().trim() : ""
  const target = [lot, change.dishName].filter(Boolean).join(" – ")
  const fromText = change.fromDisplay ?? formatValue(change.from, change.unit, change.field)
  const toText = change.toDisplay ?? formatValue(change.to, change.unit, change.field)
  return `${target ? `${target} · ` : ""}${change.fieldLabel}: ${fromText} → ${toText}`
}
