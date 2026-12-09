import assert from "node:assert/strict"
import test from "node:test"
import { mealByTime, mealWindowBlock } from "../src/utils/mealWindow.js"

const vn = clock => new Date(`2026-12-04T${clock}+07:00`)
const morning = { code: "A", name: "Bữa sáng", sortOrder: 1, servingStart: "08:00", servingEnd: "09:00" }
const midday = { code: "B", name: "Bữa chính", sortOrder: 2, servingStart: "11:00", servingEnd: "12:00" }
const finalMeal = { code: "C", name: "Bữa phụ", sortOrder: 3, servingStart: "14:00", servingEnd: "15:00" }
const meals = [finalMeal, morning, midday]

test("chọn bữa theo thứ tự và giờ kết thúc tại Việt Nam", () => {
  assert.equal(mealByTime(meals, vn("09:00:00")), "A")
  assert.equal(mealByTime(meals, vn("09:00:01")), "B")
  assert.equal(mealByTime(meals, vn("12:00:01")), "C")
  assert.equal(mealByTime(meals, vn("16:00:00")), "C")
  assert.equal(mealByTime([], vn("08:00:00")), null)
  assert.equal(mealByTime([{ ...morning, servingEnd: null }, midday], vn("08:00:00")), "B")
})

test("bữa thiếu giờ bắt đầu hoặc kết thúc, và bữa đã qua giờ, bị chặn", () => {
  for (const field of ["servingStart", "servingEnd"]) {
    assert.equal(
      mealWindowBlock("B", [morning, { ...midday, [field]: null }, finalMeal], vn("11:30:00")),
      "BGH cần cấu hình giờ bắt đầu chế biến và giờ hoàn thành phân bổ của Bữa chính trước",
    )
  }
  assert.equal(mealWindowBlock("B", meals, vn("12:00:00")), "")
  assert.equal(
    mealWindowBlock("B", meals, vn("12:00:01")),
    "Đã qua giờ hoàn thành phân bổ Bữa chính (12:00). Không tạo/bắt đầu mẻ mới",
  )
  assert.equal(mealWindowBlock("B", [], vn("12:00:01")), "")
})

test("chỉ xét bữa liền trước có món trong thực đơn ngày đó", () => {
  assert.equal(
    mealWindowBlock("B", meals, vn("09:00:00")),
    "Bữa chính mở sau 09:00 (giờ hoàn thành phân bổ Bữa sáng)",
  )
  assert.equal(mealWindowBlock("B", meals, vn("09:00:01")), "")
  assert.equal(
    mealWindowBlock("C", meals, vn("10:00:00"), ["A", "B", "C"]),
    "Bữa phụ mở sau 12:00 (giờ hoàn thành phân bổ Bữa chính)",
  )
  assert.equal(mealWindowBlock("C", meals, vn("10:00:00"), ["A", "C"]), "")
  assert.equal(mealWindowBlock("C", meals, vn("08:00:00"), ["C"]), "")
})

test("bữa liền trước thiếu giờ kết thúc và mẻ của ngày cũ", () => {
  assert.equal(
    mealWindowBlock("B", [{ ...morning, servingEnd: null }, midday], vn("11:00:00")),
    "BGH cần cấu hình giờ bắt đầu chế biến và giờ hoàn thành phân bổ của Bữa sáng trước",
  )
  assert.match(
    mealWindowBlock("B", meals, vn("08:00:00"), [], "2026-12-03"),
    /^Đã qua giờ hoàn thành phân bổ Bữa chính/,
  )
})
