import assert from "node:assert/strict"
import { test } from "node:test"
import {
  decisionLabel,
  formatReviewTime,
  sortReviewLog,
  visibleReviewEntries,
} from "../src/components/MenuReviewLog/reviewLog.js"

const entry = (id, decision, reviewedAt) => ({ id, decision, reviewedAt, feedback: id })

test("sortReviewLog: mới nhất trước và giữ mọi quyết định (duyệt lẫn yêu cầu chỉnh sửa)", () => {
  const sorted = sortReviewLog([
    entry("a", "REVISION_REQUESTED", "2026-12-08T01:00:00Z"),
    entry("c", "REVISION_REQUESTED", "2026-12-10T01:00:00Z"),
    entry("b", "APPROVED", "2026-12-09T01:00:00Z"),
  ])
  assert.deepEqual(sorted.map(item => item.id), ["c", "b", "a"])
  assert.deepEqual(sortReviewLog(null), [])
})

test("visibleReviewEntries: mặc định chỉ lần mới nhất, mở rộng thì đủ", () => {
  const items = sortReviewLog([entry("a", "APPROVED", "2026-12-08T01:00:00Z"), entry("b", "REVISION_REQUESTED", "2026-12-09T01:00:00Z")])
  assert.deepEqual(visibleReviewEntries(items, false).map(item => item.id), ["b"])
  assert.deepEqual(visibleReviewEntries(items, true).map(item => item.id), ["b", "a"])
  assert.deepEqual(visibleReviewEntries([], false), [])
})

test("decisionLabel và formatReviewTime", () => {
  assert.equal(decisionLabel("APPROVED"), "Đã duyệt")
  assert.equal(decisionLabel("REVISION_REQUESTED"), "Yêu cầu chỉnh sửa")
  assert.equal(decisionLabel("X"), "Nhận xét")
  assert.equal(formatReviewTime(null), "")
  assert.match(formatReviewTime("2026-12-09T01:30:00Z"), /08:30/)
})
