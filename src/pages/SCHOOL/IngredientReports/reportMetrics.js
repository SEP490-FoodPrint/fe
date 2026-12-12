/**
 * Tính toán số liệu thực tế cho trang Thống kê & Báo cáo Nguyên liệu (không dùng dữ liệu giả hay thống kê tiền).
 */

const RECEIVED_STATUSES = new Set(["RECEIVED", "COMPLETED", "APPROVED"])
const TIMED_CHECK_STATUSES = new Set([
  "RECEIVED",
  "COMPLETED",
  "APPROVED",
  "ARRIVED",
  "PENDING_APPROVAL",
  "INSPECTING",
  "REJECTED",
])

export const vnTodayStr = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)

export const formatQuantity = value => {
  const num = Number(value) || 0
  return Number(num.toFixed(3))
}

const daysBetweenIso = (fromIso, toIso) => {
  const from = new Date(`${fromIso}T00:00:00.000Z`)
  const to = new Date(`${toIso}T00:00:00.000Z`)
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24))
}

export function filterDeliveriesByRange(
  deliveries = [],
  timeFilter = "ALL",
  todayStr = vnTodayStr(),
) {
  if (timeFilter === "ALL") return deliveries
  const currentMonth = todayStr.slice(0, 7)

  return deliveries.filter(d => {
    const day = String(d?.deliveryDate || "").slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
    if (timeFilter === "MONTH") return day.slice(0, 7) === currentMonth
    if (timeFilter === "WEEK") {
      const diff = daysBetweenIso(day, todayStr)
      return diff !== null && diff >= 0 && diff <= 6
    }
    return true
  })
}

export function evaluateDeliveryTiming(delivery) {
  if (!delivery || !TIMED_CHECK_STATUSES.has(delivery.status)) {
    return "NOT_APPLICABLE"
  }
  if (
    delivery.batchType !== "BATCH_1" &&
    delivery.batchType !== "BATCH_2"
  ) {
    return "NOT_APPLICABLE"
  }
  const time = String(delivery.deliveryTime || "").trim()
  if (!/^\d{2}:\d{2}$/.test(time)) return "NOT_APPLICABLE"
  const cutoff = delivery.batchType === "BATCH_1" ? "06:15" : "08:45"
  return time > cutoff ? "LATE" : "ON_TIME"
}

export function evaluateInventoryItem(item = {}, todayStr = vnTodayStr()) {
  const lots = Array.isArray(item.lots) ? item.lots : []
  const currentStock = formatQuantity(item.currentStock)
  const safetyStock = formatQuantity(item.safetyStock)

  let nearestExpiryDays = null
  for (const lot of lots) {
    const activeStatus =
      lot.status === "AVAILABLE" || lot.status === "RELEASED"
    if (!activeStatus || (Number(lot.availableQuantity) || 0) <= 0) continue
    const expiry = lot.expiryDate ? String(lot.expiryDate).slice(0, 10) : ""
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry)) continue
    const diff = daysBetweenIso(todayStr, expiry)
    if (diff !== null && (nearestExpiryDays === null || diff < nearestExpiryDays)) {
      nearestExpiryDays = diff
    }
  }

  const totalReceived = formatQuantity(
    lots.reduce((sum, lot) => sum + (Number(lot.receivedQuantity) || 0), 0),
  )

  let stockStatus = "SAFE"
  let stockLabel = "Đủ dùng"
  if (safetyStock > 0) {
    const ratio = currentStock / safetyStock
    if (ratio < 0.3) {
      stockStatus = "DANGER"
      stockLabel = "Báo động thiếu"
    } else if (ratio < 0.5) {
      stockStatus = "WARNING"
      stockLabel = "Cần nhập thêm"
    }
  } else if (currentStock <= 0) {
    stockStatus = "WARNING"
    stockLabel = "Chưa có tồn kho"
  }

  let expiryType = "SAFE"
  let expiryLabel = "Chưa có lô tồn"
  if (nearestExpiryDays !== null) {
    if (nearestExpiryDays <= 0) {
      expiryType = "DANGER"
      expiryLabel =
        nearestExpiryDays === 0
          ? "Hết hạn hôm nay"
          : `Đã quá hạn ${Math.abs(nearestExpiryDays)} ngày`
    } else if (nearestExpiryDays <= 30) {
      expiryType = "WARNING"
      expiryLabel = `Cận date (${nearestExpiryDays} ngày)`
    } else {
      expiryType = "SAFE"
      expiryLabel = `Còn ${nearestExpiryDays} ngày`
    }
  } else if (currentStock > 0) {
    expiryType = "SAFE"
    expiryLabel = "Không giới hạn HSD"
  }

  const needsAttention =
    stockStatus === "DANGER" ||
    stockStatus === "WARNING" ||
    expiryType === "DANGER" ||
    expiryType === "WARNING"

  return {
    ...item,
    currentStock,
    safetyStock,
    totalReceived,
    nearestExpiryDays,
    stockStatus,
    stockLabel,
    expiryType,
    expiryLabel,
    needsAttention,
  }
}

export function computeKpiStats(filteredDeliveries = [], evaluatedInventory = []) {
  const activeDeliveries = filteredDeliveries.filter(
    d => d?.status !== "CANCELLED",
  )
  const totalDeliveries = activeDeliveries.length
  const passedCount = activeDeliveries.filter(d =>
    RECEIVED_STATUSES.has(d.status),
  ).length
  const rejectedCount = activeDeliveries.filter(
    d => d.status === "REJECTED",
  ).length
  const decidedCount = passedCount + rejectedCount
  const pendingCount = Math.max(0, totalDeliveries - decidedCount)
  const passRate = decidedCount
    ? Math.round((passedCount / decidedCount) * 100)
    : null

  let onTimeCount = 0
  let lateCount = 0
  for (const d of activeDeliveries) {
    const timing = evaluateDeliveryTiming(d)
    if (timing === "ON_TIME") onTimeCount += 1
    else if (timing === "LATE") lateCount += 1
  }
  const checkedTimeCount = onTimeCount + lateCount
  const onTimeRate = checkedTimeCount
    ? Math.round((onTimeCount / checkedTimeCount) * 100)
    : null

  const totalDry = evaluatedInventory.length
  const safeDryCount = evaluatedInventory.filter(
    it => it.stockStatus === "SAFE",
  ).length
  const safeRate = totalDry ? Math.round((safeDryCount / totalDry) * 100) : 100
  const expiringOrExpiredCount = evaluatedInventory.filter(
    it => it.expiryType === "DANGER" || it.expiryType === "WARNING",
  ).length
  const expiredOrCriticalCount = evaluatedInventory.filter(
    it => it.expiryType === "DANGER" || it.stockStatus === "DANGER",
  ).length
  const needOrderCount = evaluatedInventory.filter(
    it => it.stockStatus === "DANGER" || it.stockStatus === "WARNING",
  ).length

  return {
    totalDeliveries,
    passedCount,
    rejectedCount,
    decidedCount,
    pendingCount,
    passRate,
    onTimeCount,
    lateCount,
    checkedTimeCount,
    onTimeRate,
    totalDry,
    safeDryCount,
    safeRate,
    expiringOrExpiredCount,
    expiredOrCriticalCount,
    needOrderCount,
  }
}

export function buildDeliveryChartData(filteredDeliveries = []) {
  const byDate = new Map()

  for (const d of filteredDeliveries) {
    if (!d || d.status === "CANCELLED") continue
    const rawDate = String(d.deliveryDate || "").slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) continue
    if (!byDate.has(rawDate)) {
      const [y, m, day] = rawDate.split("-")
      byDate.set(rawDate, {
        rawDate,
        date: `${day}/${m}`,
        fullDate: `${day}/${m}/${y}`,
        passed: 0,
        rejected: 0,
        pending: 0,
      })
    }
    const entry = byDate.get(rawDate)
    if (RECEIVED_STATUSES.has(d.status)) entry.passed += 1
    else if (d.status === "REJECTED") entry.rejected += 1
    else entry.pending += 1
  }

  return Array.from(byDate.values())
    .sort((a, b) => a.rawDate.localeCompare(b.rawDate))
    .slice(-10)
}

export function buildConsolidatedRows(
  evaluatedInventory = [],
  filteredDeliveries = [],
  { searchKeyword = "", typeFilter = "ALL", alertOnly = false } = {},
) {
  const rows = []

  for (const it of evaluatedInventory) {
    const typeLabel =
      it.dryStockKind === "SEASONING" ? "Lưu kho – Gia vị" : "Lưu kho – Đồ khô"
    rows.push({
      id: `dry-${it.id || it.code}`,
      code: it.code || "--",
      name: it.name || "Nguyên liệu",
      type: "DRY",
      typeLabel,
      unit: it.unit || "kg",
      deliveredQty: it.totalReceived,
      currentStock: it.currentStock,
      safetyStock: it.safetyStock,
      supplierName: it.supplierName || "Chưa gán NCC",
      stockStatus: it.stockStatus,
      stockLabel: it.stockLabel,
      expiryLabel: it.expiryLabel,
      expiryType: it.expiryType,
      needsAttention: it.needsAttention,
    })
  }

  const freshMap = new Map()
  for (const d of filteredDeliveries) {
    if (!d || d.status === "CANCELLED" || d.status === "REJECTED") continue
    const isReceived = RECEIVED_STATUSES.has(d.status)
    const itemsList =
      Array.isArray(d.items) && d.items.length > 0
        ? d.items
        : Array.isArray(d.deliveryItems)
          ? d.deliveryItems
          : []

    for (const it of itemsList) {
      const ingName = it.ingredientName || it.name
      if (!ingName) continue
      const hType = it.handlingType || "DIRECT_USE"
      if (hType !== "DIRECT_USE" && hType !== "FRESH") continue

      const unit = it.unit || "kg"
      const key = `${ingName.toLowerCase()}__${unit.toLowerCase()}`
      if (!freshMap.has(key)) {
        freshMap.set(key, {
          id: `fresh-${it.ingredientId || it.id || key}`,
          code: "--",
          name: ingName,
          type: "FRESH",
          typeLabel: "Tươi sống",
          unit,
          deliveredQty: 0,
          currentStock: null,
          safetyStock: null,
          supplierName:
            (it.supplierName && it.supplierName !== "Nhà cung cấp đối tác"
              ? it.supplierName
              : null) ||
            (d.supplierName && d.supplierName !== "Nhà cung cấp đối tác"
              ? d.supplierName
              : null) ||
            "Chưa gán NCC",
          stockStatus: "SAFE",
          stockLabel: isReceived ? "Đã tiếp nhận" : "Đang chờ nhận",
          expiryLabel: "Chế biến trong ngày",
          expiryType: "SAFE",
          needsAttention: false,
          hasReceived: isReceived,
        })
      }
      const entry = freshMap.get(key)
      if (isReceived) {
        entry.hasReceived = true
        entry.stockLabel = "Đã tiếp nhận"
        entry.deliveredQty = formatQuantity(
          entry.deliveredQty +
            (Number(
              it.deliveredQty ??
                it.actualQuantity ??
                it.orderedQty ??
                it.requestedQuantity,
            ) || 0),
        )
      }
    }
  }

  for (const freshRow of freshMap.values()) {
    rows.push(freshRow)
  }

  const q = searchKeyword.trim().toLowerCase()
  return rows.filter(r => {
    if (typeFilter === "FRESH" && r.type !== "FRESH") return false
    if (typeFilter === "DRY" && r.type !== "DRY") return false
    if (alertOnly && !r.needsAttention) return false
    if (
      q &&
      !r.name.toLowerCase().includes(q) &&
      !r.supplierName.toLowerCase().includes(q) &&
      !r.code.toLowerCase().includes(q)
    ) {
      return false
    }
    return true
  })
}
