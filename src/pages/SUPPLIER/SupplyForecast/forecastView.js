import { NO_DATA_TEXT } from "../../../constants/ui.js"

export const BATCH_NUMBERS = [1, 2]
export const SUSPENDED_LABEL = "Đang tạm dừng liên kết"
export const BATCH_STATUS_LABELS = { FORECAST: "Dự trù", ORDERED: "Đã đặt", DELIVERED: "Đã giao" }
export const TIMELINE_MENU_LABELS = {
  NO_MENU: "Chưa lên thực đơn",
  PARTIAL_MENU: "Chưa đủ thực đơn",
  MEAL_PAUSED: "Nghỉ bán trú cả tuần",
}

export const DEFAULT_WEEK_LABELS = {
  NEXT: "Tuần sau có thực đơn đã duyệt",
  CURRENT: "Tuần này có thực đơn đã duyệt",
  LATEST: "Tuần gần nhất có thực đơn đã duyệt",
  NONE: "Trường chưa có tuần nào có thực đơn đã duyệt",
}

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
const FULL_WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"]
const quantityFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 })

function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? "")) return null
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null
}

function addDays(value, days) {
  const date = parseDate(value)
  if (!date) return null
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const shortDate = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

export const shiftWeek = (weekStart, offset) => addDays(weekStart, offset * 7)

export function formatWeekRange(weekStart) {
  const end = addDays(weekStart, 6)
  return end ? `${shortDate(weekStart)}–${shortDate(end)}` : NO_DATA_TEXT
}

export function formatDayLabel(iso, { long = false } = {}) {
  const date = parseDate(iso)
  if (!date) return NO_DATA_TEXT

  const day = date.getUTCDay()
  return long ? `${FULL_WEEKDAYS[day]} ngày ${shortDate(iso)}` : `${WEEKDAYS[day]} ${shortDate(iso)}`
}

export function buildSendTimeline(schools) {
  const entries = schools.flatMap(school => BATCH_NUMBERS.map(batchNo => {
    const batch = school[`batch${batchNo}`]
    return { school, batchNo, start: batch?.start ?? null, end: batch?.end ?? null }
  }))

  return entries.sort((a, b) => {
    if (a.start !== b.start) {
      if (a.start === null) return 1
      if (b.start === null) return -1
      // HH:mm has the same order as the corresponding time of day.
      return a.start < b.start ? -1 : 1
    }
    return a.batchNo - b.batchNo
      || (a.school.schoolName ?? "").localeCompare(b.school.schoolName ?? "", "vi")
  })
}

export function getVisibleBatchStatus(menuStatus, batchStatus, forecastPaused) {
  if (batchStatus === "ORDERED" || batchStatus === "DELIVERED") return batchStatus
  if (batchStatus === "FORECAST" && menuStatus === "OK" && !forecastPaused) return "FORECAST"
  return "NONE"
}

export function getEmptyCellLabel(day, batchStatus, forecastPaused) {
  if (forecastPaused && day.menuStatus !== "MEAL_PAUSED" && day.menuStatus !== "OUT_OF_CONTRACT") {
    return "Đang tạm dừng — không hiển thị dự trù"
  }

  switch (day.menuStatus) {
    case "NO_MENU":
      return "Trường chưa lên thực đơn"
    case "PARTIAL_MENU":
      return `Trường chưa lên đủ thực đơn cho toàn trường (đã duyệt ${day.approvedGrades ?? NO_DATA_TEXT}/${day.totalGrades ?? NO_DATA_TEXT} khối)`
    case "DATA_INCOMPLETE":
      return "Dữ liệu thực đơn của trường chưa đầy đủ"
    case "MEAL_PAUSED":
      return "Nghỉ bán trú"
    case "OUT_OF_CONTRACT":
      return "Ngoài thời hạn hợp đồng"
    case "OK":
      if (batchStatus === "NONE") {
        return "Không có nguyên liệu do bạn cung cấp"
      }
      return NO_DATA_TEXT
    default:
      return NO_DATA_TEXT
  }
}

export function formatQuantity(value) {
  if (value == null || value === "") return NO_DATA_TEXT
  const number = Number(value)
  return Number.isFinite(number) ? quantityFormat.format(number) : NO_DATA_TEXT
}
