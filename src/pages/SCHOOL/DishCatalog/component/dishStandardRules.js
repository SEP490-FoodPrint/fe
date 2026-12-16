import { findMeasurementUnit, normalizeUnit } from "../../../../utils/measurementUnits.js"

const QUANTITY_PATTERN = /^(?:0|[1-9]\d{0,10})(?:\.\d{1,3})?$/

export function validQuantity(value) {
  const text = String(value ?? "").trim()
  return QUANTITY_PATTERN.test(text) && Number(text) > 0
}

export function toSmallestUnit(quantity, unit) {
  if (quantity == null || quantity === "")
    return { quantity: "", unit: unit || "g" }
  const u = (unit || "g").trim().toLowerCase()
  const val = Number(quantity)
  if (isNaN(val)) return { quantity, unit: unit || "g" }
  if (u === "kg") {
    return {
      quantity: Number((val * 1000).toFixed(3)).toString(),
      unit: "g",
    }
  }
  if (u === "l" || u === "lít" || u === "lit") {
    return {
      quantity: Number((val * 1000).toFixed(3)).toString(),
      unit: "ml",
    }
  }
  return { quantity, unit: unit || "g" }
}

export function uniformRecipeUnit(items, units) {
  if (!items.length) return null
  const symbols = items.map(({ unit }) => {
    if (!normalizeUnit(unit)) return undefined
    return findMeasurementUnit(units, toSmallestUnit(1, unit).unit)?.symbol
  })
  const [first] = symbols
  return first && symbols.every(symbol => symbol === first) ? first : null
}

/** FR-004: so khớp symbol (kể cả alias), không quy đổi lượng khi so mốc. */
export function standardThreshold(lines, standardUnit, unitGroup, units = []) {
  const symbol = unit => normalizeUnit(findMeasurementUnit(units, unit)?.symbol ?? unit)
  const unit = symbol(standardUnit)
  const same = lines.filter(line => symbol(line.unit) === unit)
  if (!same.length) return null
  const total = Math.round(
    same.reduce((sum, line) => sum + (Number(line.requiredQuantity) || 0), 0) * 1000,
  ) / 1000
  const comparison = unitGroup === "COUNT"
    ? "bằng"
    : same.length === lines.length ? "lớn hơn hoặc bằng" : "lớn hơn"
  return { total, comparison }
}

export function standardQuantityIssue(lines, standardQuantity, standardUnit, unitGroup, units = []) {
  if (!normalizeUnit(standardUnit)) return "Chọn đơn vị mốc chuẩn."
  if (!validQuantity(standardQuantity))
    return "Mốc chuẩn phải dương, tối đa 3 chữ số thập phân."
  const threshold = standardThreshold(lines, standardUnit, unitGroup, units)
  if (!threshold) return ""
  const { total, comparison } = threshold
  const value = Number(standardQuantity)
  const valid = unitGroup === "COUNT"
    ? value === total
    : comparison === "lớn hơn" ? value > total : value >= total
  if (valid) return ""
  const unit = findMeasurementUnit(units, standardUnit)?.symbol ?? standardUnit
  const reason = comparison === "lớn hơn"
    ? "tổng nguyên liệu và gia vị cùng đơn vị, món còn nguyên liệu dùng đơn vị khác"
    : "tổng nguyên liệu và gia vị cùng đơn vị"
  return `Mốc chuẩn phải ${comparison} ${total} ${unit} (${reason}).`
}

/** Danh sách khối của trường chưa có khẩu phần hợp lệ cho món ăn. */
export function dishMissingGrades(dish, grades = []) {
  if (!Array.isArray(grades) || !grades.length) return []
  const coveredGradeIds = new Set(
    (dish?.gradeRecipes || [])
      .filter((profile) => {
        if (!profile?.gradeId) return false
        const hasQty = Number(profile.portionQuantity) > 0
        const hasLines = Array.isArray(profile.lines) && profile.lines.length > 0
        return hasQty || hasLines
      })
      .map((profile) => profile.gradeId),
  )
  return grades.filter((grade) => !coveredGradeIds.has(grade.id))
}
