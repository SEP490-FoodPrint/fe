export const SAMPLE_FIELDS = [
  { name: "sampleGrams", label: "Lượng mẫu cho món tính theo gam", unit: "g", minimum: 100 },
  { name: "sampleMilliliters", label: "Lượng mẫu cho món tính theo mililít", unit: "ml", minimum: 150 },
]

// TASK-35: mức khuyến nghị cho mỗi đơn vị đếm (nguyên một quả/hộp/cái); thấp hơn vẫn lưu được.
export const COUNT_UNIT_RECOMMENDED = 1

// Người dùng có thể gõ dấu phẩy thập phân; backend nhận dấu chấm.
export const normalizeAmount = value => String(value ?? "").trim().replace(",", ".")

export const isValidAmount = value => {
  const amount = normalizeAmount(value)
  return /^(?:0|[1-9]\d{0,8})(?:\.\d{1,3})?$/.test(amount) && Number(amount) > 0
}

export const belowMinimum = (value, minimum) => isValidAmount(value) && Number(normalizeAmount(value)) < minimum

/** State form: g/ml dạng chuỗi và `countUnits` là map unitId → chuỗi lượng mẫu. */
export const toForm = policy => ({
  ...Object.fromEntries(SAMPLE_FIELDS.map(({ name }) => [name, policy[name] ?? ""])),
  countUnits: Object.fromEntries((policy.countUnits ?? []).map(unit => [unit.unitId, unit.quantity ?? ""])),
})

export const formChanged = (form, saved) =>
  SAMPLE_FIELDS.some(({ name }) => form[name] !== saved[name]) ||
  (saved.countUnits ?? []).some(unit => form.countUnits?.[unit.unitId] !== unit.quantity)

export const formValid = (form, saved) =>
  SAMPLE_FIELDS.every(({ name }) => isValidAmount(form[name])) &&
  (saved.countUnits ?? []).every(unit => isValidAmount(form.countUnits?.[unit.unitId]))

export const toPayload = (form, saved) => ({
  ...Object.fromEntries(SAMPLE_FIELDS.map(({ name }) => [name, normalizeAmount(form[name])])),
  countUnits: (saved.countUnits ?? []).map(unit => ({
    unitId: unit.unitId,
    quantity: normalizeAmount(form.countUnits?.[unit.unitId]),
  })),
})
