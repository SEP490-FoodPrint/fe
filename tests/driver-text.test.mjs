import assert from "node:assert/strict"
import { test } from "node:test"
import { driverText, formatDriverPhone } from "../src/utils/driverText.js"

test("driverText ghép tên và SĐT tài xế, bỏ giá trị giữ chỗ", () => {
  assert.equal(driverText("Nguyễn Văn An", "0912345678"), "Nguyễn Văn An · 0912 345 678")
  assert.equal(driverText("Nguyễn Văn An", null), "Nguyễn Văn An")
  assert.equal(driverText(null, "0912345678"), "0912 345 678")
  assert.equal(driverText("Chưa phân công (Chờ NCC điều xe)", "--"), "")
  assert.equal(driverText("Lái xe (29C-12345)", "--"), "")
  assert.equal(driverText(undefined, undefined), "")
  assert.equal(formatDriverPhone("+84912"), "+84912")
})
