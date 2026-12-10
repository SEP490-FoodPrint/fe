/** "2026-12-14" → "14/12/2026". */
export const dmy = day => (day ? String(day).split("-").reverse().join("/") : "")

/** Thời điểm ISO → "10/12/2026 14:05" theo giờ Việt Nam. */
export const dateTime = iso =>
  iso
    ? new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(iso))
    : ""

export const onOffLabel = enabled => (enabled ? "Bật ghi blockchain" : "Tắt ghi blockchain")

export const STATUS_LABELS = {
  SCHEDULED: "Chờ hiệu lực",
  CURRENT: "Đang áp dụng",
  PAST: "Đã qua",
  CANCELLED: "Đã huỷ",
}
