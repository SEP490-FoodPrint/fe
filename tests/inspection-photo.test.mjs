import assert from "node:assert/strict"
import { test } from "node:test"
import { inspectionPhotoError, inspectionPhotoRequired } from "../src/pages/SCHOOL/IngredientInspect/component/inspectionPhoto.js"

test("người duyệt chính và Không đạt bắt buộc ảnh, bộ phận khác Đạt thì tùy chọn", () => {
  assert.equal(inspectionPhotoRequired("PRIMARY", "APPROVE"), true)
  assert.equal(inspectionPhotoRequired("REQUIRED", "REJECT"), true)
  assert.equal(inspectionPhotoRequired("OPTIONAL", "REJECT"), true)
  assert.equal(inspectionPhotoRequired("REQUIRED", "APPROVE"), false)
  assert.equal(inspectionPhotoRequired("OPTIONAL", "APPROVE"), false)
})

test("câu báo thiếu ảnh khớp BE", () => {
  const photo = {}
  assert.equal(inspectionPhotoError("PRIMARY", "APPROVE", null), "Người duyệt chính phải kèm ảnh nguyên liệu.")
  assert.equal(inspectionPhotoError("OPTIONAL", "REJECT", null), "Chọn Không đạt phải kèm ảnh nguyên liệu.")
  assert.equal(inspectionPhotoError("PRIMARY", "REJECT", photo), "")
  assert.equal(inspectionPhotoError("REQUIRED", "APPROVE", null), "")
})
