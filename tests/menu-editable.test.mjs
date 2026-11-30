import assert from "node:assert/strict"
import { test } from "node:test"
import { isMenuEditable } from "../src/pages/SCHOOL/MenuPlanning/menuEditable.js"

test("chỉ sửa thực đơn nháp hoặc bị BGH trả về", () => {
  for (const status of ["DRAFT", "REVISION_REQUIRED", "REVISION_REQUESTED"]) assert.equal(isMenuEditable(status), true)
  for (const status of ["PENDING_APPROVAL", "APPROVED", undefined]) assert.equal(isMenuEditable(status), false)
})
