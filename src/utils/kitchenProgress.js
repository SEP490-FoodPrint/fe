// Cảnh báo tiến độ chế biến theo khung giờ ăn (giờ Việt Nam), gộp mọi khối thành một dòng mỗi bữa.
// - Còn ≤ 90 phút đến giờ ăn mà khối chưa nấu xong: cảnh báo vàng.
// - Còn ≤ 30 phút hoặc đã quá giờ ăn: cảnh báo đỏ.
// - Đã nấu xong nhưng chưa lưu đủ mẫu: luôn nhắc (cam), không phụ thuộc giờ.
export const WARN_BEFORE_MINUTES = 90
export const DANGER_BEFORE_MINUTES = 30

const MEAL_NAME = { LUNCH: "bữa trưa", AFTERNOON: "bữa xế" }
const LEVEL_ORDER = { danger: 0, warning: 1, sample: 2 }

export const vietnamMinutes = (now = Date.now()) => {
  const date = new Date(now + 7 * 3600 * 1000)
  return date.getUTCHours() * 60 + date.getUTCMinutes()
}

const clockMinutes = (value) => {
  const match = /^(\d{2}):(\d{2})$/.exec(String(value || ""))
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

/** Tên phạm vi của một thực đơn trong ngày: các khối hoặc "Toàn trường". */
export const progressMenuLabel = (menu) =>
  menu?.isSchoolWide || !menu?.grades?.length
    ? "Toàn trường"
    : menu.grades.map((grade) => grade.name).join(", ")

export const PROGRESS_STATUS_TEXT = {
  NOT_STARTED: "Chưa nấu",
  IN_PROGRESS: "Đang nấu",
  COOKED_NO_SAMPLE: "Chưa lưu mẫu",
  DONE: "Xong",
}

const dishList = (names) => (names.length ? ` (${names.slice(0, 3).join(", ")}${names.length > 3 ? ", …" : ""})` : "")

/** Gom món của mọi khối theo trạng thái; món trùng giữa các khối chỉ tính một lần. */
const uniqueDishes = (meals, statuses) => {
  const seen = new Map()
  for (const meal of meals)
    for (const dish of meal.pendingDishes || [])
      if (statuses.includes(dish.status)) seen.set(dish.dishId || dish.name, dish.name)
  return [...seen.values()]
}

/**
 * Cảnh báo hiện trên màn tiến độ chế biến: mỗi bữa một dòng (không tách theo khối), nặng nhất trước.
 * mealTimes: { lunch: "HH:MM", afternoon: "HH:MM" } theo cấu hình BGH.
 */
export function kitchenProgressAlerts(progress, mealTimes, now = Date.now()) {
  const current = vietnamMinutes(now)
  const alerts = []
  for (const mealType of ["LUNCH", "AFTERNOON"]) {
    const meals = (progress?.menus || [])
      .flatMap((menu) => menu.meals || [])
      .filter((meal) => meal.mealType === mealType && meal.status !== "DONE")
    if (!meals.length) continue
    const mealName = MEAL_NAME[mealType]
    const parts = []
    let level = null

    const unfinishedNames = uniqueDishes(meals, ["NOT_STARTED", "IN_PROGRESS"])
    const unfinished = unfinishedNames.length || meals.reduce((sum, meal) => sum + meal.notStarted + meal.cooking, 0)
    const time = mealTimes?.[mealType === "LUNCH" ? "lunch" : "afternoon"]
    const mealAt = clockMinutes(time)
    let head = `${mealName.charAt(0).toUpperCase()}${mealName.slice(1)}`
    if (unfinished > 0 && mealAt !== null) {
      const left = mealAt - current
      if (left < 0 || left <= WARN_BEFORE_MINUTES) {
        level = left <= DANGER_BEFORE_MINUTES ? "danger" : "warning"
        head = left < 0 ? `Quá giờ ăn ${mealName} (${time})` : `Còn ${left} phút đến giờ ăn ${mealName} (${time})`
        parts.push(
          meals.every((meal) => meal.status === "NOT_STARTED")
            ? `chưa bắt đầu nấu${dishList(unfinishedNames)}`
            : `${unfinished} món chưa nấu xong${dishList(unfinishedNames)}`,
        )
      }
    }

    const sampleNames = uniqueDishes(meals, ["COOKED_NO_SAMPLE"])
    const noSample = sampleNames.length || meals.reduce((sum, meal) => sum + meal.cookedNoSample, 0)
    if (noSample > 0) {
      level = level || "sample"
      parts.push(`${noSample} món đã nấu xong nhưng chưa lưu đủ mẫu 24h${dishList(sampleNames)}`)
    }

    if (parts.length) alerts.push({ menuId: "all", mealType, level, text: `${head}: ${parts.join("; ")}.` })
  }
  return alerts.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level])
}
