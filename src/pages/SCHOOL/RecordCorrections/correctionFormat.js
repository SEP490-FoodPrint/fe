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

/** Ngày dạng YYYY-MM-DD hiện thành dd/mm/yyyy; số lượng kèm đơn vị. */
export function formatValue(value, unit) {
  if (value === null || value === undefined || value === "") return "Trống"
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (day) return `${day[3]}/${day[2]}/${day[1]}`
  const number = Number(value)
  const text = Number.isFinite(number) ? number.toLocaleString("vi-VN", { maximumFractionDigits: 3 }) : value
  return unit ? `${text} ${unit}` : text
}

/** Một dòng tóm tắt cho hàng danh sách: ưu tiên fromDisplay/toDisplay nếu có. */
export function summarizeChange(change) {
  const lot = change.label ? change.label.split("·").pop().trim() : ""
  const target = [lot, change.dishName].filter(Boolean).join(" – ")
  const fromText = change.fromDisplay ?? formatValue(change.from, change.unit)
  const toText = change.toDisplay ?? formatValue(change.to, change.unit)
  return `${target ? `${target} · ` : ""}${change.fieldLabel}: ${fromText} → ${toText}`
}
