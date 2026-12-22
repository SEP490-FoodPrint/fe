import assert from "node:assert/strict"
import test from "node:test"
import { dateForSelectedWeek } from "../src/utils/menuDays.js"

test("chọn tuần đang diễn ra thì mở hôm nay; tuần khác hoặc cuối tuần mở Thứ Hai", () => {
  // Tuần 21/12–25/12/2026, hôm nay Thứ Ba 22/12.
  assert.equal(dateForSelectedWeek("2026-12-21", "2026-12-22"), "2026-12-22")
  assert.equal(dateForSelectedWeek("2026-12-21", "2026-12-25"), "2026-12-25")
  // Tuần sau / tuần trước: Thứ Hai của tuần đó.
  assert.equal(dateForSelectedWeek("2026-12-28", "2026-12-22"), "2026-12-28")
  assert.equal(dateForSelectedWeek("2026-12-14", "2026-12-22"), "2026-12-14")
  // Thứ Bảy, Chủ nhật không có thực đơn: mở Thứ Hai.
  assert.equal(dateForSelectedWeek("2026-12-21", "2026-12-26"), "2026-12-21")
  // Ngày không hợp lệ: giữ Thứ Hai.
  assert.equal(dateForSelectedWeek("2026-12-21", ""), "2026-12-21")
})
