import http from "../01_axios"

// Yêu cầu nhập hàng Đợt 1 theo tuần (BE specs/weekly-batch1-order).
const BASE_URL = "/supply-request-weeks"

const quiet = { notifyOnError: false }
const unwrap = response => response?.data ?? null

const SupplyWeekService = {
  /** Nhu cầu Đợt 1 từng ngày của tuần (trường). */
  demand: weekStart =>
    http.get(`${BASE_URL}/demand`, { params: { weekStart }, ...quiet }).then(unwrap),
  /** Danh sách yêu cầu tuần của trường hoặc NCC đang đăng nhập. */
  list: (weekStart, { signal } = {}) =>
    http
      .get(BASE_URL, { params: weekStart ? { weekStart } : {}, signal, ...quiet })
      .then(response => (Array.isArray(response?.data) ? response.data : [])),
  detail: id => http.get(`${BASE_URL}/${id}`, quiet).then(unwrap),
  /** days: [{ date, deliveryTime: "HH:mm" }] */
  create: ({ weekStart, days, note }) =>
    http.post(BASE_URL, { weekStart, days, note: note || null }, quiet).then(unwrap),
  updateDay: (id, date, body) =>
    http.patch(`${BASE_URL}/${id}/days/${date}`, body, quiet).then(unwrap),
  /** sources: [{ ingredientEntryId, sourceFacilityId }] */
  accept: (id, { vehiclePlate, driverName, driverPhone, sources }) =>
    http
      .post(`${BASE_URL}/${id}/accept`, { vehiclePlate, driverName, driverPhone, sources }, quiet)
      .then(unwrap),
  /**
   * NCC sửa chuyến của một ngày tới khi trường xác nhận xe đến (BE specs/weekly-delivery-day-edit).
   * body chỉ gồm phần thay đổi: { vehiclePlate?, driverName?, driverPhone?, sources?: [{ ingredientEntryId, sourceFacilityId }] }
   */
  updateDelivery: (id, deliveryId, body) =>
    http.patch(`${BASE_URL}/${id}/deliveries/${deliveryId}`, body, quiet).then(unwrap),
}

/** Bỏ khoảng trắng, dấu chấm, gạch nối, ngoặc; đầu +84 / 84 đổi thành 0 (giống backend). */
export const normalizePhone = value => {
  const digits = String(value || "").replace(/[\s.()-]/g, "")
  if (digits.startsWith("+84")) return `0${digits.slice(3)}`
  if (/^84\d{9}$/.test(digits)) return `0${digits.slice(2)}`
  return digits
}

/** Thông tin vận chuyển khi NCC tiếp nhận tuần; trả về lỗi theo từng ô (rỗng nếu hợp lệ). */
export const validateTransport = ({ plate, driverName, driverPhone }) => {
  const errors = {}
  const name = String(driverName || "").trim().replace(/\s+/g, " ")
  if (!String(plate || "").trim()) errors.plate = "Nhập biển số xe giao hàng"
  if (!name) errors.driverName = "Nhập tên tài xế"
  else if (name.length < 2) errors.driverName = "Tên tài xế phải có ít nhất 2 ký tự"
  else if (name.length > 100) errors.driverName = "Tên tài xế tối đa 100 ký tự"
  else if (!/^\p{L}[\p{L}\p{M} .'-]*$/u.test(name)) errors.driverName = "Tên tài xế chỉ gồm chữ cái và khoảng trắng"
  if (!String(driverPhone || "").trim()) errors.driverPhone = "Nhập số điện thoại tài xế"
  else if (!/^0[35789]\d{8}$/.test(normalizePhone(driverPhone)))
    errors.driverPhone = "Số di động Việt Nam 10 số, ví dụ 0912345678"
  return errors
}

/** 0912345678 → 0912 345 678 */
export const formatPhone = value =>
  /^\d{10}$/.test(value || "") ? `${value.slice(0, 4)} ${value.slice(4, 7)} ${value.slice(7)}` : value || ""

export const errorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback

const DAY_NAMES = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]

/** "2026-12-07" → "T2 07/12" */
export function dayLabel(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number)
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return `${DAY_NAMES[day]} ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`
}

export function formatDMY(iso) {
  const [y, m, d] = String(iso || "").slice(0, 10).split("-")
  return d ? `${d}/${m}/${y}` : "—"
}

/** Thứ Hai của tuần chứa ngày `iso` (YYYY-MM-DD). */
export function mondayOf(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  const shift = (date.getUTCDay() + 6) % 7
  date.setUTCDate(date.getUTCDate() - shift)
  return date.toISOString().slice(0, 10)
}

export function addDaysIso(iso, days) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return date.toISOString().slice(0, 10)
}

export const formatQty = value => {
  const num = Number(value)
  if (!Number.isFinite(num)) return String(value ?? "")
  return num.toLocaleString("vi-VN", { maximumFractionDigits: 3 })
}

export const WEEK_STATUS_TONE = {
  WAITING_SUPPLIER: "warning",
  ACCEPTED: "success",
  COMPLETED: "default",
}

export default SupplyWeekService
