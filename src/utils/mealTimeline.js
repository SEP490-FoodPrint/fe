export const BATCH_PROCESSES = {
  sr1: "SUPPLY_REQUEST_BATCH_1",
  dr1: "DELIVERY_RECEIPT_BATCH_1",
  sr2: "SUPPLY_REQUEST_BATCH_2",
  dr2: "DELIVERY_RECEIPT_BATCH_2",
}

export const BATCH_PROCESS_LABELS = {
  [BATCH_PROCESSES.sr1]: "Tạo yêu cầu nhập hàng đợt 1",
  [BATCH_PROCESSES.dr1]: "Nhận đơn hàng đợt 1",
  [BATCH_PROCESSES.sr2]: "Tạo yêu cầu nhập hàng đợt 2",
  [BATCH_PROCESSES.dr2]: "Nhận đơn hàng đợt 2",
}

/** Mốc so với giờ nhận hàng (TASK-22: chỉ còn giờ bắt đầu chế biến của bữa). */
export function mealCookPoint(meal) {
  return meal.servingStart || null
}

export function batchTimes(windows) {
  const times = new Map(windows.map(({ process, time }) => [process, time]))
  return Object.fromEntries(
    Object.entries(BATCH_PROCESSES).map(([point, process]) => [point, times.get(process) || null]),
  )
}

/** Mốc điểm danh phải trước mốc tạo yêu cầu nhập hàng Đợt 2 (BE specs/foodprint-updates mục 6). */
export function attendanceOrderIssue(attendance, sr2) {
  if (!attendance || !sr2 || attendance < sr2) return null
  return {
    process: "MEAL_ATTENDANCE",
    message: `Giờ điểm danh phải trước ${BATCH_PROCESS_LABELS[BATCH_PROCESSES.sr2]} (${sr2}).`,
  }
}

export function batchOrderIssues(times) {
  const issues = []
  let previous
  for (const [point, process] of Object.entries(BATCH_PROCESSES)) {
    const time = times[point]
    if (!time) continue
    if (previous) {
      const allowEqual = previous.point === "dr1" && point === "sr2"
      if (time < previous.time || (!allowEqual && time === previous.time)) {
        const label = BATCH_PROCESS_LABELS[previous.process]
        issues.push({
          process,
          message: allowEqual
            ? `Giờ này không được sớm hơn ${label} (${previous.time}).`
            : `Giờ này phải sau ${label} (${previous.time}).`,
        })
      }
    }
    previous = { point, process, time }
  }
  return issues
}

export function missingServingTimes(meal) {
  const issues = []
  if (meal.isActive && !meal.servingStart) {
    issues.push({ field: "servingStart", message: "Bữa đang hoạt động phải có giờ bắt đầu chế biến." })
  }
  if (meal.isActive && !meal.servingEnd) {
    issues.push({ field: "servingEnd", message: "Bữa đang hoạt động phải có giờ hoàn thành phân bổ." })
  }
  return issues
}

export function earlyCookPointMessage({ meal, cookPoint, receiptTime }, context) {
  const detail = `${cookPoint} sớm hơn giờ nhận hàng đợt 1 (${receiptTime}).`
  if (context === "currentMeal") return `Giờ bắt đầu chế biến ${detail}`
  if (context === "otherMeal") return `Cần sửa trước: bữa "${meal.name}" có giờ bắt đầu chế biến ${detail}`
  return `Bữa "${meal.name}" có giờ bắt đầu chế biến ${detail}`
}

/** Chỉ nhận các bữa chưa xóa. */
export function timelineViolations(meals, { dr1, dr2 }) {
  const violations = []
  let hasSecondBatchMeal = false
  for (const meal of meals) {
    if (!meal.isActive) continue
    const cookPoint = mealCookPoint(meal)
    if (cookPoint === null) continue
    if (dr1 && cookPoint < dr1) {
      violations.push({ process: BATCH_PROCESSES.dr1, meal, cookPoint, receiptTime: dr1 })
    }
    if (dr2 && cookPoint >= dr2) hasSecondBatchMeal = true
  }
  if (dr2 && !hasSecondBatchMeal) {
    violations.push({
      process: BATCH_PROCESSES.dr2,
      message: `Cần ít nhất một bữa đang hoạt động có giờ bắt đầu chế biến từ ${dr2} (giờ nhận hàng đợt 2) trở đi.`,
    })
  }
  return violations
}

function timelineSortKey(item) {
  if (item.type === "batch") {
    const time = item.sr || item.dr
    if (!time) return { group: 0, time: "", kind: 0, order: item.batch }
    return { group: 1, time, kind: 0, order: item.batch }
  }
  const time = item.meal.servingStart
  if (!time) return { group: 2, time: "", kind: 1, order: item.meal.sortOrder ?? 0 }
  return { group: 1, time, kind: 1, order: item.meal.sortOrder ?? 0 }
}

/** Sắp xếp các đợt (nếu đã tải times) và bữa ăn theo timeline dọc. */
export function buildTimelineItems(meals, times) {
  const items = []
  if (times) {
    for (const batch of [1, 2]) {
      const sr = times[`sr${batch}`] || null
      const dr = times[`dr${batch}`] || null
      items.push({
        type: "batch",
        key: `batch-${batch}`,
        batch,
        sr,
        dr,
        configured: Boolean(dr),
      })
    }
  }
  for (const meal of meals ?? []) {
    items.push({
      type: "meal",
      key: `meal-${meal.id}`,
      meal,
    })
  }
  return items.sort((a, b) => {
    const ka = timelineSortKey(a)
    const kb = timelineSortKey(b)
    if (ka.group !== kb.group) return ka.group - kb.group
    if (ka.time !== kb.time) return ka.time < kb.time ? -1 : 1
    if (ka.kind !== kb.kind) return ka.kind - kb.kind
    return ka.order - kb.order
  })
}

/** Tổng hợp cảnh báo vi phạm timeline (D2, D3, D6) cho danh sách và từng thẻ bữa. */
export function mealWarnings(meals, times) {
  const messages = []
  const byMealId = {}
  const addBadge = (mealId, label) => {
    if (!mealId) return
    ;(byMealId[mealId] ??= []).push(label)
  }

  for (const violation of timelineViolations(meals ?? [], times ?? {})) {
    if (violation.meal) {
      messages.push(earlyCookPointMessage(violation, "windows"))
      addBadge(violation.meal.id, "Nấu trước giờ nhận hàng đợt 1")
    } else if (violation.message) {
      messages.push(violation.message)
    }
  }

  for (const meal of meals ?? []) {
    if (meal.isActive && (!meal.servingStart || !meal.servingEnd)) {
      messages.push(`Bữa "${meal.name}" chưa có giờ bắt đầu chế biến và giờ hoàn thành phân bổ.`)
      addBadge(meal.id, "Chưa có giờ")
    }
  }

  return { messages, byMealId }
}
