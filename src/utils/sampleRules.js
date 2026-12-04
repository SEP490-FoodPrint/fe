import { NO_DATA_TEXT } from "../constants/ui.js"
import { findMeasurementUnit, normalizeUnit, quantityMilli } from "./measurementUnits.js"
import { formatSmallQuantity } from "./quantity.js"

// QĐ 1246/QĐ-BYT: mẫu thức ăn đặc tối thiểu 100 g, thức ăn lỏng tối thiểu 150 ml.
// BE kiểm tra mức tối thiểu của trường cho đơn vị đếm trong retained-sample.service.ts.
export const MINIMUM_SAMPLE_QUANTITY = { g: 100, ml: 150 }

export function minimumSampleQuantity(unit) {
  const symbol = normalizeUnit(unit)
  return Object.hasOwn(MINIMUM_SAMPLE_QUANTITY, symbol) ? MINIMUM_SAMPLE_QUANTITY[symbol] : 0
}

export function sampleUnitOptions(units) {
  return units.filter(unit =>
    unit.status === "ACTIVE" && (minimumSampleQuantity(unit.symbol) || unit.group === "COUNT"),
  )
}

export function selectedSampleUnit(options, preferredUnit) {
  return findMeasurementUnit(options, preferredUnit) ?? findMeasurementUnit(options, "g")
}

export function formatSampleQuantity(quantity, unit) {
  return quantity != null && quantity !== "" && unit
    ? formatSmallQuantity(quantity, unit)
    : NO_DATA_TEXT
}

// Trả về thông báo lỗi, hoặc "" nếu lượng mẫu hợp lệ.
export function sampleQuantityError(quantity, unit, unitGroup) {
  const value = Number(quantity)
  if (quantity === "" || quantity === null || quantity === undefined || !Number.isFinite(value) || value <= 0)
    return "Vui lòng nhập lượng mẫu lưu là số dương."
  const normalizedUnit = normalizeUnit(unit)
  const minimum = minimumSampleQuantity(normalizedUnit)
  if (!minimum) {
    if (normalizedUnit && unitGroup === "COUNT")
      return quantityMilli(quantity) === null ? "Lượng mẫu lưu được nhập tối đa 3 chữ số thập phân." : ""
    return "Đơn vị mẫu lưu phải là g, ml hoặc đơn vị đếm."
  }
  if (value < minimum)
    return normalizedUnit === "g"
      ? `Mẫu thức ăn đặc tối thiểu ${minimum} g (QĐ 1246/QĐ-BYT).`
      : `Mẫu thức ăn lỏng tối thiểu ${minimum} ml (QĐ 1246/QĐ-BYT).`
  return ""
}
