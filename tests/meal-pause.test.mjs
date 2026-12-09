import assert from "node:assert/strict"
import { test } from "node:test"
import { pauseOn, pauseText } from "../src/lib/mealPause.js"

const pauses = [{ fromDate: "2026-12-11", toDate: "2026-12-12", reason: "Lý do" }]

test("pauseOn: ngày nằm trong khoảng tạm dừng (kể cả đầu, cuối), ngoài khoảng thì null", () => {
  assert.equal(pauseOn(pauses, "2026-12-10"), null)
  assert.equal(pauseOn(pauses, "2026-12-11"), pauses[0])
  assert.equal(pauseOn(pauses, "2026-12-12T00:00:00.000Z"), pauses[0])
  assert.equal(pauseOn(pauses, "2026-12-13"), null)
  assert.equal(pauseOn(undefined, "2026-12-11"), null)
  assert.equal(pauseOn(pauses, ""), null)
})

test("pauseText: ghi nghỉ bán trú kèm lý do, rỗng khi không có đợt", () => {
  assert.equal(pauseText(pauses[0]), "Nghỉ bán trú: Lý do")
  assert.equal(pauseText(null), "")
})

test("pauseOn: chưa có ngày trở lại (toDate rỗng) thì nghỉ liên tục từ ngày bắt đầu", () => {
  const open = [{ fromDate: "2026-12-11", toDate: null, reason: "Lý do" }]
  assert.equal(pauseOn(open, "2026-12-10"), null)
  assert.equal(pauseOn(open, "2026-12-11"), open[0])
  assert.equal(pauseOn(open, "2027-02-01"), open[0])
})
