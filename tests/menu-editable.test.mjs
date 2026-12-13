import assert from "node:assert/strict"
import { test } from "node:test"
import { isDraftMenuDeletable, isMenuEditable } from "../src/pages/SCHOOL/MenuPlanning/menuEditable.js"
import { weekMenuSummary } from "../src/services/MenuService/academicWeekView.js"

test("chỉ sửa thực đơn nháp hoặc bị BGH trả về", () => {
  for (const status of ["DRAFT", "REVISION_REQUIRED", "REVISION_REQUESTED"]) assert.equal(isMenuEditable(status), true)
  for (const status of ["PENDING_APPROVAL", "APPROVED", undefined]) assert.equal(isMenuEditable(status), false)
})

test("chỉ xóa thực đơn bản nháp chưa từng gửi duyệt", () => {
  assert.equal(isDraftMenuDeletable({ status: "DRAFT", submittedAt: null, reviewCount: 0 }), true)
  assert.equal(isDraftMenuDeletable({ weeklyStatus: "DRAFT", submittedAt: null }), true)
  assert.equal(isDraftMenuDeletable({ status: "DRAFT", submittedAt: "2026-12-13T00:00:00Z" }), false)
  assert.equal(isDraftMenuDeletable({ status: "DRAFT", submittedAt: null, reviewCount: 1 }), false)
  for (const status of ["PENDING_APPROVAL", "REVISION_REQUIRED", "REVISION_REQUESTED", "APPROVED"]) {
    assert.equal(isDraftMenuDeletable({ status, submittedAt: null }), false)
  }
  assert.equal(isDraftMenuDeletable(null), false)
})

test("weekMenuSummary truyền submittedAt cho bản nháp đã từng gửi duyệt", () => {
  const freshDraft = weekMenuSummary([{ weeklyMenuId: "m1", status: "DRAFT", submittedAt: null }], [])
  assert.equal(freshDraft.status, "DRAFT")
  assert.equal(freshDraft.submittedAt, false)
  assert.equal(isDraftMenuDeletable(freshDraft), true)

  const resubmitted = weekMenuSummary([{ weeklyMenuId: "m2", status: "DRAFT", submittedAt: "2026-12-10T01:00:00Z" }], [])
  assert.equal(resubmitted.submittedAt, true)
  assert.equal(isDraftMenuDeletable(resubmitted), false)
})
