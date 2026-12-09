// Logic thuần của trang "Lịch nhắc việc": dựng form từ GET /school-time-windows/me,
// kiểm tra trùng quy tắc backend và dựng body cho PUT. Không import React/MUI để test bằng node --test.
import {
  BATCH_PROCESSES,
  BATCH_PROCESS_LABELS,
  attendanceOrderIssue,
  batchOrderIssues,
  batchTimes,
  earlyCookPointMessage,
  timelineViolations,
} from "../../../../utils/mealTimeline.js"

/** Sáu quy trình theo đúng thứ tự backend trả về và yêu cầu khi lưu. */
export const SCHOOL_PROCESSES = [
  "MENU_SUBMISSION",
  BATCH_PROCESSES.sr1,
  BATCH_PROCESSES.dr1,
  "MEAL_ATTENDANCE",
  BATCH_PROCESSES.sr2,
  BATCH_PROCESSES.dr2,
]

/** Chỉ mốc nộp thực đơn có thứ trong tuần; các mốc khác là giờ hằng ngày. */
export const WEEKLY_PROCESS = "MENU_SUBMISSION"

// Nhãn dự phòng khi API không trả `label`; trùng SCHOOL_PROCESS_LABELS ở backend.
export const PROCESS_LABELS = {
  MENU_SUBMISSION: "Tạo thực đơn",
  ...BATCH_PROCESS_LABELS,
  MEAL_ATTENDANCE: "Điểm danh",
}

export const DAY_OF_WEEK_OPTIONS = [
  { value: "1", label: "Thứ Hai" },
  { value: "2", label: "Thứ Ba" },
  { value: "3", label: "Thứ Tư" },
  { value: "4", label: "Thứ Năm" },
  { value: "5", label: "Thứ Sáu" },
  { value: "6", label: "Thứ Bảy" },
  { value: "7", label: "Chủ nhật" },
]

export const SHELF_DAYS_FIELD = "dryStockMinShelfDays"
export const DEFAULT_SHELF_DAYS = 7
export const MIN_SHELF_DAYS = 1
export const MAX_SHELF_DAYS = 365

/** Nhóm quy trình theo khối hiển thị trên trang (khối hạn dùng nhập kho tách riêng). */
export const SECTION_PROCESSES = {
  menu: ["MENU_SUBMISSION"],
  supply: Object.values(BATCH_PROCESSES),
  attendance: ["MEAL_ATTENDANCE"],
}

export const MESSAGES = {
  time: "Giờ phải có dạng HH:mm, ví dụ 07:30",
  menuDay: "Chọn thứ từ Thứ Hai đến Chủ nhật",
  menuNeedsTime: "Chọn giờ đi kèm thứ đã chọn, hoặc bỏ trống cả hai",
  menuNeedsDay: "Chọn thứ đi kèm giờ đã nhập, hoặc bỏ trống cả hai",
  menuLock: "Hạn nộp phải trước giờ khoá thực đơn (23:59 Chủ nhật)",
  shelfDays: `Nhập số nguyên từ ${MIN_SHELF_DAYS} đến ${MAX_SHELF_DAYS}, hoặc để trống để dùng mặc định ${DEFAULT_SHELF_DAYS} ngày`,
}

const TIME_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const DAY_VALUES = DAY_OF_WEEK_OPTIONS.map(option => option.value)

const text = value => (value === null || value === undefined ? "" : String(value).trim())

/** Khoá lỗi của một ô: `<PROCESS>.dayOfWeek` hoặc `<PROCESS>.time`. */
export const fieldKey = (process, part) => `${process}.${part}`

function appendError(errors, key, message) {
  errors[key] = errors[key] ? `${errors[key]}\n${message}` : message
}

export const isValidTime = value => TIME_REGEX.test(text(value))

export const isValidShelfDays = value => {
  const days = text(value)
  return /^\d{1,3}$/.test(days) && Number(days) >= MIN_SHELF_DAYS && Number(days) <= MAX_SHELF_DAYS
}

/** Form dùng chuỗi cho mọi ô; chuỗi rỗng nghĩa là chưa thiết lập. */
export function toForm(data) {
  const items = Array.isArray(data?.windows) ? data.windows : []
  const byProcess = new Map(items.map(item => [item?.process, item]))
  return {
    windows: Object.fromEntries(
      SCHOOL_PROCESSES.map(process => {
        const item = byProcess.get(process)
        const time = text(item?.time).slice(0, 5)
        const day = process === WEEKLY_PROCESS ? text(item?.dayOfWeek) : ""
        return [
          process,
          {
            dayOfWeek: DAY_VALUES.includes(day) ? day : "",
            time: isValidTime(time) ? time : "",
          },
        ]
      }),
    ),
    [SHELF_DAYS_FIELD]: isValidShelfDays(data?.[SHELF_DAYS_FIELD]) ? text(data[SHELF_DAYS_FIELD]) : "",
  }
}

/** Nhãn quy trình ưu tiên `label` do API trả về. */
export function labelsFrom(data) {
  const labels = { ...PROCESS_LABELS }
  for (const item of Array.isArray(data?.windows) ? data.windows : []) {
    if (SCHOOL_PROCESSES.includes(item?.process) && text(item.label)) labels[item.process] = text(item.label)
  }
  return labels
}

/** Kiểm tra phía client trùng quy tắc của schoolTimeWindowsBodySchema; trả về { [khoá ô]: thông báo }. */
export function validateForm(form, meals) {
  const errors = {}
  const windowOf = process => form?.windows?.[process] || {}

  for (const process of SCHOOL_PROCESSES) {
    const time = text(windowOf(process).time)
    if (time && !isValidTime(time)) errors[fieldKey(process, "time")] = MESSAGES.time
  }

  const day = text(windowOf(WEEKLY_PROCESS).dayOfWeek)
  const menuTime = text(windowOf(WEEKLY_PROCESS).time)
  const dayKey = fieldKey(WEEKLY_PROCESS, "dayOfWeek")
  const menuTimeKey = fieldKey(WEEKLY_PROCESS, "time")
  if (day && !DAY_VALUES.includes(day)) errors[dayKey] = MESSAGES.menuDay
  else if (day && !menuTime) errors[menuTimeKey] = MESSAGES.menuNeedsTime
  else if (!day && menuTime) errors[dayKey] = MESSAGES.menuNeedsDay
  else if (day === "7" && menuTime === "23:59") errors[menuTimeKey] = MESSAGES.menuLock

  const shelfDays = text(form?.[SHELF_DAYS_FIELD])
  if (shelfDays && !isValidShelfDays(shelfDays)) errors[SHELF_DAYS_FIELD] = MESSAGES.shelfDays

  const times = batchTimes(SECTION_PROCESSES.supply.map(process => {
    const time = text(windowOf(process).time)
    return { process, time: isValidTime(time) ? time : null }
  }))
  const attendanceTime = text(windowOf("MEAL_ATTENDANCE").time)
  const attendanceIssue = attendanceOrderIssue(isValidTime(attendanceTime) ? attendanceTime : null, times.sr2)
  if (attendanceIssue) appendError(errors, fieldKey(attendanceIssue.process, "time"), attendanceIssue.message)
  for (const { process, message } of batchOrderIssues(times)) {
    appendError(errors, fieldKey(process, "time"), message)
  }
  if (Array.isArray(meals)) {
    for (const violation of timelineViolations(meals, times)) {
      appendError(
        errors,
        fieldKey(violation.process, "time"),
        violation.message ?? earlyCookPointMessage(violation, "windows"),
      )
    }
  }

  return errors
}

/** Body cho PUT /school-time-windows/me: đủ 6 quy trình đúng thứ tự, ô trống gửi null. */
export function buildPayload(form) {
  const windows = SCHOOL_PROCESSES.map(process => {
    const item = form?.windows?.[process] || {}
    const time = text(item.time) || null
    if (process !== WEEKLY_PROCESS) return { process, time }
    const day = text(item.dayOfWeek)
    return { process, dayOfWeek: day ? Number(day) : null, time }
  })
  const shelfDays = text(form?.[SHELF_DAYS_FIELD])
  return { windows, [SHELF_DAYS_FIELD]: shelfDays ? Number(shelfDays) : null }
}

const sameWindow = (a, b) => text(a?.time) === text(b?.time) && text(a?.dayOfWeek) === text(b?.dayOfWeek)

export const isProcessChanged = (form, saved, process) =>
  !sameWindow(form?.windows?.[process], saved?.windows?.[process])

export const isShelfDaysChanged = (form, saved) => text(form?.[SHELF_DAYS_FIELD]) !== text(saved?.[SHELF_DAYS_FIELD])

export const isFormChanged = (form, saved) =>
  SCHOOL_PROCESSES.some(process => isProcessChanged(form, saved, process)) || isShelfDaysChanged(form, saved)

const isProcessConfigured = (saved, process) =>
  Boolean(text(saved?.windows?.[process]?.time) || text(saved?.windows?.[process]?.dayOfWeek))

export const hasAnyConfigured = saved =>
  SCHOOL_PROCESSES.some(process => isProcessConfigured(saved, process)) || Boolean(text(saved?.[SHELF_DAYS_FIELD]))

/** Trạng thái badge của một khối: "changed" | "saved" | "empty". */
export function sectionStatus(processes, form, saved) {
  if (processes.some(process => isProcessChanged(form, saved, process))) return "changed"
  return processes.some(process => isProcessConfigured(saved, process)) ? "saved" : "empty"
}

export function shelfDaysStatus(form, saved) {
  if (isShelfDaysChanged(form, saved)) return "changed"
  return text(saved?.[SHELF_DAYS_FIELD]) ? "saved" : "empty"
}

/** Chuyển `error.fields` của lỗi 400 thành lỗi tại ô của form. */
export function serverFieldErrors(fields) {
  const errors = {}
  for (const item of Array.isArray(fields) ? fields : []) {
    const field = text(item?.field)
    const message = text(item?.message)
    if (!field || !message) continue
    let key = ""
    const match = /^windows\.(\d+)\.(\w+)$/.exec(field)
    if (match && SCHOOL_PROCESSES[Number(match[1])])
      key = fieldKey(SCHOOL_PROCESSES[Number(match[1])], match[2] === "dayOfWeek" ? "dayOfWeek" : "time")
    else if (field === SHELF_DAYS_FIELD) key = SHELF_DAYS_FIELD
    if (key) appendError(errors, key, message)
  }
  return errors
}

/** Lỗi khi lưu: thông báo cho notice (ưu tiên lỗi cụ thể đầu tiên) và lỗi tại ô nếu backend trả về. */
export function parseSaveError(failure, fallback) {
  const data = failure?.response?.data
  const fields = serverFieldErrors(data?.error?.fields ?? data?.errors)
  const message = Object.values(fields)[0]?.split("\n", 1)[0] || text(data?.message) || text(failure?.message) || fallback
  return { message, fields }
}
