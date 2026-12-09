import assert from "node:assert/strict"
import test from "node:test"
import { formatOverdueMeal, overdueForStep } from "../src/utils/mealOverdue.js"

const meal = { schoolMealId: "meal-id", code: "MEAL_3", name: "Bữa phụ sáng", currentStep: 3, servingEnd: "09:00" }

test("TC2: bữa dở ở bước 3 chỉ hiện ở màn 3, 4 và 5", () => {
  for (const step of [1, 2]) assert.deepEqual(overdueForStep([meal], step), [])
  for (const step of [3, 4, 5]) assert.deepEqual(overdueForStep([meal], step), [meal])
})

test("danh sách rỗng không có cảnh báo", () => {
  assert.deepEqual(overdueForStep([], 5), [])
})

test("cảnh báo dùng tên và giờ của API, kèm trường nếu là dữ liệu cho NCC", () => {
  assert.equal(formatOverdueMeal(meal), "Bữa phụ sáng đã quá giờ hoàn thành phân bổ (09:00). Đang chờ: Nấu xong mẻ.")
  assert.equal(
    formatOverdueMeal({ ...meal, currentStep: 1, schoolName: "Trường Minh Khai" }),
    "Trường Minh Khai · Bữa phụ sáng đã quá giờ hoàn thành phân bổ (09:00). Đang chờ: NCC khai báo giao hàng.",
  )
})
