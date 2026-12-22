import assert from "node:assert/strict"
import test from "node:test"
import { NO_DATA_TEXT } from "../src/constants/ui.js"
import {
  buildMealPayload,
  findOverlappingMeal,
  formatServingWindow,
  mealUsageLabel,
  sortMeals,
  toMealForm,
  validateMeal,
} from "../src/pages/SCHOOL/SchoolMeals/component/schoolMealRules.js"

const lunch = {
  id: "lunch",
  code: "LUNCH",
  name: "Bữa trưa",
  servingStart: "11:00",
  servingEnd: "12:00",
  sortOrder: 1,
  isActive: true,
  isDefault: true,
  inUse: false,
}
const newMealForm = { ...toMealForm(), name: "Bữa phụ", servingStart: "09:00", servingEnd: "10:00" }

test("sắp xếp tăng dần theo thứ tự, giữ thứ tự API khi trùng và không đổi danh sách gốc", () => {
  const meals = [
    { id: "a", sortOrder: 3 },
    { id: "b", sortOrder: 2 },
    lunch,
    { id: "c", sortOrder: 2 },
  ]
  assert.deepEqual(sortMeals(meals).map(meal => meal.id), ["lunch", "b", "c", "a"])
  assert.deepEqual(meals.map(meal => meal.id), ["a", "b", "lunch", "c"])
})

test("tên bắt buộc và tối đa 100 ký tự", () => {
  for (const name of ["", "   ", "A".repeat(101)]) {
    assert.ok(validateMeal({ ...newMealForm, name }, []).name, name)
  }
  assert.deepEqual(validateMeal({ ...newMealForm, name: "A".repeat(100) }, []), {})
})

test("giờ đúng HH:mm và đúng thứ tự, bữa ẩn được để trống", () => {
  const hidden = { ...toMealForm(), name: "Bữa phụ", isActive: false }
  const current = { ...lunch, isDefault: false }
  for (const patch of [{}, { servingEnd: "12:00" }]) {
    assert.deepEqual(validateMeal({ ...hidden, ...patch }, [], current), {})
  }

  for (const time of ["7:00", "24:00", "11:60", "11:00:00"]) {
    for (const field of ["servingStart", "servingEnd"]) {
      assert.ok(validateMeal({ ...newMealForm, [field]: time }, [])[field], time)
    }
  }
  for (const servingEnd of ["10:59", "11:00"]) {
    assert.ok(validateMeal({ ...newMealForm, servingStart: "11:00", servingEnd }, []).servingEnd)
  }
  assert.deepEqual(validateMeal({ ...newMealForm, servingStart: "11:00", servingEnd: "12:00" }, []), {})
  assert.equal("cookCutoff" in toMealForm(lunch), false)
})

test("form D9 bỏ thứ tự từ dữ liệu bữa cũ", () => {
  assert.equal("sortOrder" in toMealForm(lunch), false)
  assert.equal("sortOrder" in toMealForm(), false)
})

test("chồng giờ theo nửa khoảng và thông báo tên bữa trùng", () => {
  for (const [servingStart, servingEnd] of [["11:00", "12:00"], ["11:30", "12:30"], ["10:30", "12:30"]]) {
    const form = { ...newMealForm, servingStart, servingEnd }
    assert.equal(findOverlappingMeal(form, [lunch]), lunch)
    assert.match(validateMeal(form, [lunch]).servingEnd, /Bữa trưa/)
  }
  for (const [servingStart, servingEnd] of [["10:00", "11:00"], ["12:00", "13:00"]]) {
    assert.deepEqual(validateMeal({ ...newMealForm, servingStart, servingEnd }, [lunch]), {})
  }
})

test("kiểm chồng giờ bỏ qua bữa ẩn, bữa khác thiếu giờ và chính bữa đang sửa", () => {
  const form = { ...newMealForm, servingStart: "11:30", servingEnd: "12:30" }
  assert.deepEqual(validateMeal(form, [
    { ...lunch, id: "hidden", isActive: false },
    { ...lunch, id: "no-start", servingStart: null },
    { ...lunch, id: "no-end", servingEnd: null },
  ]), {})
  assert.deepEqual(validateMeal({ ...form, isActive: false }, [lunch], { id: "hidden" }), {})
  assert.equal(findOverlappingMeal({ ...form, servingEnd: "" }, [lunch]), undefined)
  assert.deepEqual(validateMeal({ ...form, servingEnd: "" }, [lunch]), {
    servingEnd: "Bữa đang hoạt động phải có giờ hoàn thành phân bổ.",
  })
  assert.deepEqual(validateMeal(toMealForm(lunch), [lunch], lunch), {})
})

test("payload chuyển giờ trống thành null, không gửi code, chỉ gửi trạng thái khi được sửa", () => {
  const form = { ...toMealForm(), name: " Bữa phụ ", code: "IGNORED" }
  assert.deepEqual(buildMealPayload(form), {
    name: "Bữa phụ",
    servingStart: null,
    servingEnd: null,
  })
  assert.equal("isRequired" in buildMealPayload(form), false)
  const snack = { ...lunch, id: "snack", isDefault: false }
  assert.deepEqual(buildMealPayload({ ...form, sortOrder: "4", isActive: false }, snack), {
    name: "Bữa phụ",
    servingStart: null,
    servingEnd: null,
    isActive: false,
  })
  assert.equal("isRequired" in buildMealPayload(toMealForm(snack), snack), false)
  // Bữa mặc định cũng được dừng hẳn / hoạt động lại nên payload luôn gửi trạng thái.
  assert.equal(buildMealPayload(toMealForm(lunch), lunch).isActive, true)
  assert.equal(buildMealPayload({ ...toMealForm(lunch), isActive: false }, lunch).isActive, false)
})

test("sửa bữa có thứ tự cũ tối đa vẫn hợp lệ và payload không gửi thứ tự", () => {
  const meal = { ...lunch, sortOrder: 32767 }
  const form = toMealForm(meal)
  assert.deepEqual(validateMeal(form, [meal], meal), {})
  assert.equal("sortOrder" in buildMealPayload(form, meal), false)
})

test("hiện nhãn sử dụng theo dữ liệu API", () => {
  assert.equal(mealUsageLabel(true), "Đang sử dụng")
  assert.equal(mealUsageLabel(false), "Chưa sử dụng")
})

test("hiện khung phát theo các mốc giờ có sẵn", () => {
  assert.equal(formatServingWindow(lunch), "11:00–12:00")
  assert.equal(formatServingWindow({ ...lunch, servingEnd: null }), "Từ 11:00")
  assert.equal(formatServingWindow({ ...lunch, servingStart: null }), "Đến 12:00")
  assert.equal(formatServingWindow({ servingStart: null, servingEnd: null }), NO_DATA_TEXT)
})
