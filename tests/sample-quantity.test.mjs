import assert from "node:assert/strict"
import { test } from "node:test"
import { quantityWithSample, sampleLine, sampleShare } from "../src/utils/sampleQuantity.js"

test("quantityWithSample: số lượng đặt = cần dùng + phần lấy thêm cho lưu mẫu", () => {
  assert.equal(quantityWithSample("10", "0.3"), 10.3)
  assert.equal(quantityWithSample(10, 0.1 + 0.2), 10.3) // không lệch số thực
  assert.equal(quantityWithSample("5", null), 5)
  assert.equal(quantityWithSample(undefined, "1.25"), 1.25)
  assert.equal(quantityWithSample("abc", "-2"), 0)
})

test("sampleShare: phần lưu mẫu gồm phần lấy thêm và phần bù đã nằm trong số lượng đặt", () => {
  assert.equal(sampleShare("0.3"), 0.3)
  assert.equal(sampleShare("0.3", "0.2"), 0.5)
  assert.equal(sampleShare(null, undefined), 0)
  assert.equal(sampleShare("0", "0"), 0)
})

test("sampleLine: dòng nhỏ chỉ hiện khi có phần lưu mẫu", () => {
  assert.equal(sampleLine(0.3, "kg"), "gồm 0,3 kg lưu mẫu")
  assert.equal(sampleLine(5, ""), "gồm 5 lưu mẫu")
  assert.equal(sampleLine(0, "kg"), "")
  assert.equal(sampleLine(1.5, "quả", value => `[${value}]`), "gồm [1.5] quả lưu mẫu")
})
