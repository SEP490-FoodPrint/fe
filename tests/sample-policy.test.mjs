import assert from "node:assert/strict"
import test from "node:test"
import {
  belowMinimum,
  COUNT_UNIT_RECOMMENDED,
  formChanged,
  formValid,
  isValidAmount,
  normalizeAmount,
  SAMPLE_FIELDS,
  toForm,
  toPayload,
} from "../src/pages/SCHOOL/SamplePolicy/component/samplePolicyConfig.js"

test("accepts positive decimal amounts and normalizes the decimal comma", () => {
  assert.equal(normalizeAmount(" 80,125 "), "80.125")
  for (const value of ["0.001", "100", "150,125"]) {
    assert.equal(isValidAmount(value), true, value)
  }
  for (const value of ["", "0", "-1", "1.2345", "1e3", "1000000000"]) {
    assert.equal(isValidAmount(value), false, value)
  }
})

test("TASK-35: warns below one count unit and rejects zero", () => {
  // Mức chung cho đơn vị đếm đã bỏ; mỗi đơn vị đếm có ô riêng với khuyến nghị 1.
  assert.equal(SAMPLE_FIELDS.some(({ name }) => name === "sampleCountUnits"), false)
  assert.equal(COUNT_UNIT_RECOMMENDED, 1)
  assert.equal(isValidAmount("0.5"), true)
  assert.equal(belowMinimum("0.5", COUNT_UNIT_RECOMMENDED), true)
  assert.equal(belowMinimum("1", COUNT_UNIT_RECOMMENDED), false)
  assert.equal(isValidAmount("0"), false)
  assert.equal(belowMinimum("0", COUNT_UNIT_RECOMMENDED), false)
})

test("TASK-35: form keeps one amount per count unit and sends them all", () => {
  const saved = {
    sampleGrams: "100",
    sampleMilliliters: "150",
    countUnits: [
      { unitId: "box", symbol: "hộp", name: "Hộp", quantity: "2" },
      { unitId: "fruit", symbol: "quả", name: "Quả", quantity: "1" },
    ],
  }
  const form = toForm(saved)
  assert.deepEqual(form.countUnits, { box: "2", fruit: "1" })
  assert.equal(formChanged(form, saved), false)

  const edited = { ...form, countUnits: { ...form.countUnits, fruit: "0,5" } }
  assert.equal(formChanged(edited, saved), true)
  assert.equal(formValid(edited, saved), true)
  assert.deepEqual(toPayload(edited, saved), {
    sampleGrams: "100",
    sampleMilliliters: "150",
    countUnits: [
      { unitId: "box", quantity: "2" },
      { unitId: "fruit", quantity: "0.5" },
    ],
  })
  assert.equal(formValid({ ...form, countUnits: { ...form.countUnits, box: "0" } }, saved), false)
})

test("warns below the sample minimum without invalidating the amount", () => {
  assert.equal(isValidAmount("99,999"), true)
  assert.equal(belowMinimum("99,999", 100), true)
  assert.equal(belowMinimum("100", 100), false)
  assert.equal(belowMinimum("149,999", 150), true)
  assert.equal(belowMinimum("150", 150), false)
  assert.equal(belowMinimum("0", 100), false)
})
