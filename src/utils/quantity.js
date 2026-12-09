// Định lượng theo suất (recipe, gia vị/suất, lượng mẫu) dùng đơn vị nhỏ nhất: g, ml.
// Tổng lượng (lượng dùng của lô, số lượng giao/nhận, tổng lượng ca ăn) dùng formatLargeQuantity: kg, l.
// Count units stay unchanged: there is no weight-to-volume or count conversion.
const UNITS = {
  kg: ["g", 3], kilogram: ["g", 3], kilogam: ["g", 3],
  g: ["g", 0], gr: ["g", 0], gram: ["g", 0], gam: ["g", 0],
  l: ["ml", 3], lit: ["ml", 3], "lít": ["ml", 3],
  liter: ["ml", 3], litre: ["ml", 3],
  ml: ["ml", 0], milliliter: ["ml", 0], millilitre: ["ml", 0],
}

export function smallQuantity(quantity, unit = "") {
  const originalUnit = String(unit || "").trim()
  const key = originalUnit.toLowerCase()
  const match = Object.hasOwn(UNITS, key) ? UNITS[key] : null
  if (!match) return { quantity, unit: originalUnit }
  const [smallUnit, shift] = match
  if (quantity == null || quantity === "") return { quantity, unit: smallUnit }
  const value = String(quantity).trim()
  if (!/^-?\d+(?:\.\d+)?$/.test(value)) return { quantity, unit: originalUnit }
  if (!shift) return { quantity, unit: smallUnit }
  const negative = value.startsWith("-")
  const [whole, fraction = ""] = value.replace(/^-/, "").split(".")
  const padded = fraction.padEnd(shift, "0")
  const integer = (whole + padded.slice(0, shift)).replace(/^0+(?=\d)/, "")
  const decimal = padded.slice(shift).replace(/0+$/, "")
  const result = `${integer}${decimal ? `.${decimal}` : ""}`
  return { quantity: negative && Number(result) !== 0 ? `-${result}` : result, unit: smallUnit }
}

const DECIMAL_PATTERN = /^(-?)(\d+)(?:\.(\d+))?$/

// Số JS rất nhỏ/lớn có thể ở dạng mũ (1e-7); đổi về chuỗi thập phân thường trước khi xử lý.
function plainDecimal(value) {
  const text = String(value ?? "").trim()
  if (!/e/i.test(text)) return text
  const number = Number(text)
  return Number.isFinite(number)
    ? number.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 })
    : text
}

// Chuỗi thập phân → { digits: BigInt có dấu, scale: số chữ số sau dấu phẩy }; null nếu không phải số.
function parseDecimal(value) {
  const match = plainDecimal(value).match(DECIMAL_PATTERN)
  if (!match) return null
  const [, sign, whole, fraction = ""] = match
  const digits = BigInt(whole + fraction)
  return { digits: sign ? -digits : digits, scale: fraction.length }
}

function decimalText(digits, scale) {
  const negative = digits < 0n
  const absolute = (negative ? -digits : digits).toString().padStart(scale + 1, "0")
  const whole = scale ? absolute.slice(0, -scale) : absolute
  const fraction = scale ? absolute.slice(-scale).replace(/0+$/, "") : ""
  const text = `${whole}${fraction ? `.${fraction}` : ""}`
  return negative && text !== "0" ? `-${text}` : text
}

/**
 * Làm tròn số thập phân tới `places` chữ số, nửa lên theo trị tuyệt đối (như Decimal ROUND_HALF_UP ở BE),
 * bỏ số 0 thừa. Tính bằng BigInt nên không có đuôi lẻ của số thực. Trả null nếu không phải số.
 */
export function roundDecimal(value, places = 3) {
  const parsed = parseDecimal(value)
  if (!parsed) return null
  const { digits, scale } = parsed
  if (scale <= places) return decimalText(digits, scale)
  const divisor = 10n ** BigInt(scale - places)
  const absolute = digits < 0n ? -digits : digits
  let rounded = absolute / divisor
  if ((absolute % divisor) * 2n >= divisor) rounded += 1n
  return decimalText(digits < 0n ? -rounded : rounded, places)
}

/** Cộng các định lượng thập phân chính xác (không cộng số thực). Trả null nếu có giá trị không phải số. */
export function sumDecimals(values) {
  const parsed = values.map(parseDecimal)
  if (!parsed.length || parsed.some((item) => !item)) return null
  const scale = Math.max(...parsed.map((item) => item.scale))
  const total = parsed.reduce(
    (sum, item) => sum + item.digits * 10n ** BigInt(scale - item.scale),
    0n,
  )
  return decimalText(total, scale)
}

// Hiển thị định lượng theo g/ml, tối đa 3 chữ số thập phân.
export function formatSmallQuantity(quantity, unit = "") {
  const result = smallQuantity(quantity, unit)
  if (result.quantity == null || result.quantity === "") return "—"
  const value = roundDecimal(result.quantity) ?? result.quantity
  return `${value}${result.unit ? ` ${result.unit}` : ""}`
}

// Some older display adapters supply a single quantity/unit string.
export function formatSmallQuantityText(text) {
  const match = String(text ?? "").trim().match(/^(-?\d+(?:\.\d+)?)\s*([^\d\s]+)$/u)
  return match ? formatSmallQuantity(match[1], match[2]) : text
}

const LARGE_UNITS = { g: "kg", ml: "l" }

// Tổng lượng: từ 1000 g / 1000 ml trở lên hiển thị kg / l; nhỏ hơn giữ g / ml cho dễ đọc.
export function formatLargeQuantity(quantity, unit = "") {
  const small = smallQuantity(quantity, unit)
  if (small.quantity == null || small.quantity === "") return "—"
  const value = Number(small.quantity)
  if (!/^-?\d+(?:\.\d+)?$/.test(String(small.quantity).trim())) return "—"
  const largeUnit = LARGE_UNITS[small.unit]
  if (!largeUnit || !Number.isFinite(value)) return formatSmallQuantity(quantity, unit)
  const format = (number) => number.toLocaleString("vi-VN", { maximumFractionDigits: 3 })
  return Math.abs(value) >= 1000
    ? `${format(value / 1000)} ${largeUnit}`
    : `${format(value)} ${small.unit}`
}

export function formatLargeQuantityText(text) {
  const match = String(text ?? "").trim().match(/^(-?\d+(?:\.\d+)?)\s*([^\d\s]+)$/u)
  return match ? formatLargeQuantity(match[1], match[2]) : text
}
