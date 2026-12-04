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
  cookCutoff: "10:30",
  sortOrder: 1,
  isActive: true,
  isDefault: true,
  inUse: false,
}
const newMealForm = { ...toMealForm(), name: "Bữa phụ" }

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

test("giờ tùy chọn, đúng HH:mm và đúng thứ tự", () => {
  assert.deepEqual(validateMeal(newMealForm, []), {})
  assert.deepEqual(validateMeal({ ...newMealForm, servingEnd: "12:00" }, []), {})
  assert.deepEqual(validateMeal({ ...newMealForm, cookCutoff: "10:30" }, []), {})

  for (const time of ["7:00", "24:00", "11:60", "11:00:00"]) {
    for (const field of ["servingStart", "servingEnd", "cookCutoff"]) {
      assert.ok(validateMeal({ ...newMealForm, [field]: time }, [])[field], time)
    }
  }
  for (const servingEnd of ["10:59", "11:00"]) {
    assert.ok(validateMeal({ ...newMealForm, servingStart: "11:00", servingEnd }, []).servingEnd)
  }
  assert.ok(validateMeal({ ...newMealForm, servingStart: "11:00", cookCutoff: "11:01" }, []).cookCutoff)
  assert.deepEqual(validateMeal({
    ...newMealForm, servingStart: "11:00", servingEnd: "12:00", cookCutoff: "11:00",
  }, []), {})
})

test("thứ tự để trống hoặc là số nguyên từ 1 đến 32767", () => {
  for (const sortOrder of ["", "1", "32767"]) {
    assert.deepEqual(validateMeal({ ...newMealForm, sortOrder }, []), {})
  }
  for (const sortOrder of ["0", "-1", "32768", "1.5", "1e2", "abc"]) {
    assert.ok(validateMeal({ ...newMealForm, sortOrder }, []).sortOrder, sortOrder)
  }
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

test("bỏ qua bữa ẩn, bữa thiếu giờ và chính bữa đang sửa", () => {
  const form = { ...newMealForm, servingStart: "11:30", servingEnd: "12:30" }
  assert.deepEqual(validateMeal(form, [
    { ...lunch, id: "hidden", isActive: false },
    { ...lunch, id: "no-start", servingStart: null },
    { ...lunch, id: "no-end", servingEnd: null },
  ]), {})
  assert.deepEqual(validateMeal({ ...form, isActive: false }, [lunch]), {})
  assert.deepEqual(validateMeal({ ...form, servingEnd: "" }, [lunch]), {})
  assert.deepEqual(validateMeal(toMealForm(lunch), [lunch], lunch), {})
})

test("payload chuyển giờ trống thành null, không gửi code, chỉ gửi trạng thái khi được sửa", () => {
  const form = { ...newMealForm, name: " Bữa phụ ", code: "IGNORED" }
  assert.deepEqual(buildMealPayload(form, [lunch]), {
    name: "Bữa phụ",
    servingStart: null,
    servingEnd: null,
    cookCutoff: null,
  })
  const snack = { ...lunch, id: "snack", isDefault: false }
  assert.deepEqual(buildMealPayload({ ...form, sortOrder: "4", isActive: false }, [snack], snack), {
    name: "Bữa phụ",
    servingStart: null,
    servingEnd: null,
    cookCutoff: null,
    sortOrder: 4,
    isActive: false,
  })
  assert.equal("isActive" in buildMealPayload(toMealForm(lunch), [lunch], lunch), false)
})

test("xóa thứ tự khi sửa sẽ xếp bữa về cuối danh sách", () => {
  const form = { ...toMealForm(lunch), sortOrder: "" }
  const snack = { ...lunch, id: "snack", sortOrder: 8 }
  assert.equal(buildMealPayload(form, [lunch, snack], lunch).sortOrder, 9)
  assert.equal(buildMealPayload(form, [lunch], lunch).sortOrder, 1)
  assert.ok(validateMeal(form, [lunch, { ...snack, sortOrder: 32767 }], lunch).sortOrder)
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
