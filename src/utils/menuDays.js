// Ngày hôm nay theo giờ Việt Nam (UTC+7), dạng YYYY-MM-DD.
export const vietnamTodayISO = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

// BE không cho lập mới hoặc đổi món của ngày đã qua (menu-week.ts: assertMenuDaysEditable).
export const isPastMenuDay = dateISO => Boolean(dateISO) && dateISO < vietnamTodayISO()

/** Ngày mở khi chọn một tuần: tuần đang diễn ra thì mở hôm nay (Thứ Hai–Thứ Sáu), tuần khác mở Thứ Hai. */
export const dateForSelectedWeek = (weekStartIso, todayIso = vietnamTodayISO()) => {
  const start = Date.parse(`${weekStartIso}T00:00:00Z`)
  const today = Date.parse(`${todayIso}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(today)) return weekStartIso
  const offset = Math.round((today - start) / 86400000)
  return offset >= 0 && offset <= 4 ? todayIso : weekStartIso
}
