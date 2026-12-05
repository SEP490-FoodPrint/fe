import assert from "node:assert/strict"
import test from "node:test"
import {
  BATCH_PROCESSES,
  batchTimes,
  buildTimelineItems,
  mealCookPoint,
  mealWarnings,
  timelineViolations,
} from "../src/utils/mealTimeline.js"
import {
  mealServerErrors,
  toMealForm,
  validateMeal,
  validateMealRemoval,
} from "../src/pages/SCHOOL/SchoolMeals/component/schoolMealRules.js"
import { fieldKey, toForm, validateForm } from "../src/pages/SCHOOL/MealServingTimes/component/timeWindowConfig.js"

const { sr1, dr1, sr2, dr2 } = BATCH_PROCESSES
const standard = { sr1: "05:30", dr1: "07:00", sr2: "09:00", dr2: "10:30" }
const windowsFrom = times => Object.entries(BATCH_PROCESSES).map(([key, process]) => ({ process, time: times[key] }))
const windowsForm = times => toForm({ windows: windowsFrom({ ...standard, ...times }) })
const timeKey = process => fieldKey(process, "time")

const breakfast = {
  id: "breakfast",
  name: "Bữa sáng",
  isActive: true,
  isRequired: true,
  servingStart: "07:30",
  servingEnd: "08:30",
  cookCutoff: "07:30",
}
const lunch = {
  id: "lunch",
  name: "Bữa trưa",
  isActive: true,
  isRequired: true,
  servingStart: "11:00",
  servingEnd: "12:00",
  cookCutoff: "10:30",
}
const afternoon = {
  ...lunch,
  id: "afternoon",
  name: "Bữa xế",
  servingStart: "14:00",
  servingEnd: "15:00",
  cookCutoff: "13:30",
}
const missingBatch2 = "Cần ít nhất một bữa bắt buộc đang hoạt động có mốc nấu từ 10:30 (giờ nhận hàng đợt 2) trở đi."

test("D1: đọc giờ theo mã quy trình, mốc trống hoặc chưa có là null", () => {
  assert.deepEqual(batchTimes(windowsFrom(standard).reverse()), standard)
  assert.deepEqual(batchTimes([{ process: sr1, time: "05:30" }, { process: dr1, time: null }]), {
    sr1: "05:30", dr1: null, sr2: null, dr2: null,
  })
})

test("D2: hạn nấu ưu tiên hơn giờ phát và lỗi gắn đúng ô, biên DR1 hợp lệ", () => {
  const form = toMealForm(breakfast)
  const check = patch => validateMeal({ ...form, ...patch }, [breakfast, lunch], breakfast, standard)
  assert.deepEqual(check({ cookCutoff: "06:59" }), {
    cookCutoff: "Mốc nấu 06:59 sớm hơn giờ nhận hàng đợt 1 (07:00).",
  })
  assert.deepEqual(check({ cookCutoff: "07:00" }), {})
  assert.deepEqual(check({ cookCutoff: "", servingStart: "06:45" }), {
    servingStart: "Mốc nấu 06:45 sớm hơn giờ nhận hàng đợt 1 (07:00).",
  })
  assert.deepEqual(check({ cookCutoff: "", servingStart: "07:15" }), {})
  assert.deepEqual(check({ cookCutoff: "06:59", isActive: false }), {})
})

test("D3: đổi mốc nấu bữa cuối về trước DR2 bị chặn, đúng biên thì được lưu", () => {
  const check = cookCutoff => validateMeal({ ...toMealForm(lunch), cookCutoff }, [breakfast, lunch], lunch, standard)
  assert.deepEqual(check("10:00"), { timeline: [missingBatch2] })
  assert.deepEqual(check("10:30"), {})
})

test("D4 và D13: kiểm mọi bữa khi đổi giờ hoặc chỉ đổi hạn dùng, lùi DR1 thì hết lỗi", () => {
  const meals = [breakfast, lunch]
  const lateReceipt = windowsForm({ dr1: "08:00" })
  const earlyCook = { [timeKey(dr1)]: 'Bữa "Bữa sáng" có mốc nấu 07:30 sớm hơn giờ nhận hàng đợt 1 (08:00).' }
  assert.deepEqual(validateForm(lateReceipt, meals), earlyCook)
  assert.deepEqual(validateForm({ ...lateReceipt, dryStockMinShelfDays: "14" }, meals), earlyCook)
  assert.deepEqual(validateForm(windowsForm({ dr2: "12:00" }), meals), {
    [timeKey(dr2)]: "Cần ít nhất một bữa bắt buộc đang hoạt động có mốc nấu từ 12:00 (giờ nhận hàng đợt 2) trở đi.",
  })
  assert.deepEqual(validateForm(windowsForm({ dr1: "07:30" }), meals), {})
  assert.deepEqual(validateForm(lateReceipt, null), {})
})

test("D4/D10: giữ đủ lỗi thứ tự và từng bữa trên cùng ô DR1", () => {
  const snack = { ...breakfast, id: "snack", name: "Bữa phụ", cookCutoff: "07:45" }
  assert.deepEqual(validateForm(windowsForm({ sr1: "08:00", dr1: "08:00" }), [breakfast, snack, lunch]), {
    [timeKey(dr1)]: [
      "Giờ này phải sau Tạo yêu cầu nhập hàng đợt 1 (08:00).",
      'Bữa "Bữa sáng" có mốc nấu 07:30 sớm hơn giờ nhận hàng đợt 1 (08:00).',
      'Bữa "Bữa phụ" có mốc nấu 07:45 sớm hơn giờ nhận hàng đợt 1 (08:00).',
    ].join("\n"),
  })
})

test("D5: bỏ qua ràng buộc của đợt chưa cấu hình giờ nhận hàng", () => {
  const meal = { ...breakfast, cookCutoff: "06:59" }
  assert.deepEqual(timelineViolations([meal], { ...standard, dr1: null }), [{ process: dr2, message: missingBatch2 }])
  assert.deepEqual(validateMeal(toMealForm(meal), [meal], meal, { ...standard, dr2: null }), {
    cookCutoff: "Mốc nấu 06:59 sớm hơn giờ nhận hàng đợt 1 (07:00).",
  })
  assert.deepEqual(validateMeal(toMealForm(meal), [meal], meal, { ...standard, dr1: null, dr2: null }), {})
})

test("D6/D15: bữa mới và bữa bật lại phải có đủ giờ phát, bữa giữ ẩn được đổi tên", () => {
  const missingEnd = { ...toMealForm(breakfast), servingEnd: "" }
  assert.deepEqual(validateMeal(missingEnd, [lunch], undefined, standard), {
    servingEnd: "Bữa đang hoạt động phải có giờ kết thúc phát.",
  })
  const hidden = { ...breakfast, isActive: false, servingStart: null, servingEnd: null, cookCutoff: null }
  const form = { ...toMealForm(hidden), name: "Bữa sáng mới" }
  assert.deepEqual(validateMeal({ ...form, isActive: true }, [hidden, lunch], hidden, standard), {
    servingStart: "Bữa đang hoạt động phải có giờ bắt đầu phát.",
    servingEnd: "Bữa đang hoạt động phải có giờ kết thúc phát.",
  })
  assert.deepEqual(validateMeal(form, [hidden, lunch], hidden, standard), {})
  assert.deepEqual(validateMeal(missingEnd, [lunch]), {
    servingEnd: "Bữa đang hoạt động phải có giờ kết thúc phát.",
  })
})

test("D15: bữa khác thiếu giờ không chặn và bữa thiếu mốc nấu không thỏa DR2", () => {
  const legacy = { ...breakfast, isDefault: true, servingStart: null, servingEnd: null, cookCutoff: null }
  assert.equal(mealCookPoint(legacy), null)
  assert.deepEqual(validateMeal(toMealForm(lunch), [lunch, legacy], lunch, standard), {})
  assert.deepEqual(validateForm(windowsForm(), [lunch, legacy]), {})
  assert.deepEqual(timelineViolations([legacy], standard), [{ process: dr2, message: missingBatch2 }])
})

test("D7: chặn ẩn/xóa bữa cuối thỏa DR2 và cho lưu khi còn bữa khác thỏa", () => {
  const hiddenLunch = { ...toMealForm(lunch), isActive: false }
  assert.deepEqual(validateMeal(hiddenLunch, [breakfast, lunch], lunch, standard), { timeline: [missingBatch2] })
  assert.deepEqual(validateMeal(hiddenLunch, [breakfast, lunch, afternoon], lunch, standard), {})
  assert.deepEqual(validateMealRemoval([breakfast, lunch], lunch, standard), [missingBatch2])
  assert.deepEqual(validateMealRemoval([breakfast, lunch, afternoon], lunch, standard), [])
})

test("D10: so cặp mốc có giờ liền nhau; chỉ cặp DR1–SR2 cho phép bằng nhau", () => {
  for (const [patch, process, message] of [
    [{ sr1: "07:00" }, dr1, "Giờ này phải sau Tạo yêu cầu nhập hàng đợt 1 (07:00)."],
    [{ sr2: "06:59" }, sr2, "Giờ này không được sớm hơn Nhận đơn hàng đợt 1 (07:00)."],
    [{ sr2: "10:30" }, dr2, "Giờ này phải sau Tạo yêu cầu nhập hàng đợt 2 (10:30)."],
    [{ sr2: "10:31" }, dr2, "Giờ này phải sau Tạo yêu cầu nhập hàng đợt 2 (10:31)."],
    [{ sr2: null, dr2: "07:00" }, dr2, "Giờ này phải sau Nhận đơn hàng đợt 1 (07:00)."],
    [{ dr1: null, sr2: "05:30" }, sr2, "Giờ này phải sau Tạo yêu cầu nhập hàng đợt 1 (05:30)."],
  ]) {
    assert.deepEqual(validateForm(windowsForm(patch)), { [timeKey(process)]: message })
  }
  for (const patch of [{ sr2: "07:00" }, { sr2: null }, { sr1: null, dr1: null, sr2: null }]) {
    assert.deepEqual(validateForm(windowsForm(patch)), {})
  }
})

test("D13/D14: đổi tên bữa khác vẫn báo cả hai lỗi cũ; sửa một bữa vẫn bị chặn", () => {
  const early = { ...breakfast, cookCutoff: "06:45" }
  const snack = {
    ...breakfast, id: "snack", name: "Bữa phụ", servingStart: "09:00", servingEnd: "09:30", cookCutoff: "06:59",
  }
  const meals = [early, snack, lunch]
  const first = 'Cần sửa trước: bữa "Bữa sáng" có mốc nấu 06:45 sớm hơn giờ nhận hàng đợt 1 (07:00).'
  const second = 'Cần sửa trước: bữa "Bữa phụ" có mốc nấu 06:59 sớm hơn giờ nhận hàng đợt 1 (07:00).'
  assert.deepEqual(validateMeal({ ...toMealForm(lunch), name: "Bữa trưa mới" }, meals, lunch, standard), {
    timeline: [first, second],
  })
  assert.deepEqual(validateMeal(toMealForm(breakfast), meals, early, standard), { timeline: [second] })
  assert.deepEqual(validateMealRemoval([...meals, afternoon], afternoon, standard), [first, second])
  assert.deepEqual(validateForm(windowsForm({ dr1: "06:45" }), meals), {})
})

test("lỗi 400 của BE giữ lỗi tại ô và từng dòng timeline cho form hoặc dialog xóa", () => {
  const items = [
    { field: "cookCutoff", message: "Mốc nấu 06:59 sớm hơn giờ nhận hàng đợt 1 (07:00)." },
    { field: "timeline", message: 'Cần sửa trước: bữa "Bữa phụ" có mốc nấu 06:59 sớm hơn giờ nhận hàng đợt 1 (07:00).' },
    { field: "timeline", message: missingBatch2 },
  ]
  const expected = { cookCutoff: items[0].message, timeline: [items[1].message, items[2].message] }
  for (const data of [{ error: { fields: items } }, { errors: items }]) {
    assert.deepEqual(mealServerErrors({ response: { status: 400, data } }), expected)
    assert.deepEqual(mealServerErrors({ response: { status: 500, data } }), {})
  }
})

test("buildTimelineItems: sắp xếp đợt và bữa đúng thứ tự giờ, cùng giờ đợt đứng trước, thiếu giờ xếp cuối/đầu", () => {
  const noTimeMeal = { ...breakfast, id: "legacy", name: "Bữa cũ", servingStart: null, servingEnd: null, sortOrder: 1 }
  const sameTimeMeal = { ...breakfast, id: "same", name: "Bữa trùng giờ", servingStart: "09:00", servingEnd: "09:30", sortOrder: 2 }
  const items = buildTimelineItems(
    [noTimeMeal, breakfast, sameTimeMeal, lunch],
    { sr1: null, dr1: null, sr2: "09:00", dr2: null },
  )
  assert.deepEqual(
    items.map(item => item.key),
    ["batch-1", "meal-breakfast", "batch-2", "meal-same", "meal-lunch", "meal-legacy"],
  )
  assert.equal(items[0].configured, false)
  assert.equal(items[2].configured, false)
  assert.equal(items[2].sr, "09:00")

  const drOnly = buildTimelineItems([breakfast], { sr1: null, dr1: "07:30", sr2: "09:00", dr2: "10:30" })
  assert.deepEqual(
    drOnly.map(item => item.key),
    ["batch-1", "meal-breakfast", "batch-2"],
  )

  assert.deepEqual(
    buildTimelineItems([noTimeMeal, breakfast], null).map(item => item.key),
    ["meal-breakfast", "meal-legacy"],
  )
})

test("mealWarnings: tổng hợp D2 (context windows), D3, D6 và bỏ qua bữa đang ẩn", () => {
  const early = { ...breakfast, cookCutoff: "06:45" }
  const missingServing = { ...lunch, id: "missing", name: "Bữa thiếu giờ", servingStart: null, servingEnd: "12:00", cookCutoff: "10:30" }
  const hidden = { ...breakfast, id: "hidden", name: "Bữa ẩn", isActive: false, servingStart: null, servingEnd: null, cookCutoff: "05:00" }

  const res = mealWarnings([early, missingServing, hidden], standard)
  assert.deepEqual(res.messages, [
    'Bữa "Bữa sáng" có mốc nấu 06:45 sớm hơn giờ nhận hàng đợt 1 (07:00).',
    'Bữa "Bữa thiếu giờ" chưa có giờ phát.',
  ])
  assert.deepEqual(res.byMealId, {
    breakfast: ["Nấu trước giờ nhận hàng đợt 1"],
    missing: ["Chưa có giờ phát"],
  })

  const d3Only = mealWarnings([breakfast], standard)
  assert.deepEqual(d3Only.messages, [missingBatch2])
  assert.deepEqual(d3Only.byMealId, {})

  const noTimes = mealWarnings([missingServing], null)
  assert.deepEqual(noTimes.messages, ['Bữa "Bữa thiếu giờ" chưa có giờ phát.'])
})

test("D3 chỉ tính bữa bắt buộc, D2 vẫn áp bữa tùy chọn, validateMealRemoval chặn khi chỉ còn bữa tùy chọn", () => {
  const optionalLate = {
    ...afternoon,
    id: "optional-late",
    name: "Bữa tối tùy chọn",
    isRequired: false,
    servingStart: "17:00",
    servingEnd: "18:00",
    cookCutoff: "16:30",
  }
  const requiredEarly = { ...breakfast, cookCutoff: "08:00" }

  assert.deepEqual(
    validateMeal(toMealForm(optionalLate), [requiredEarly, optionalLate], optionalLate, standard),
    { timeline: [missingBatch2] },
  )
  assert.deepEqual(
    validateMeal(toMealForm(optionalLate), [requiredEarly, lunch, optionalLate], optionalLate, standard),
    {},
  )
  assert.deepEqual(
    validateMeal({ ...toMealForm(afternoon), isRequired: false }, [requiredEarly, afternoon], afternoon, standard),
    { timeline: [missingBatch2] },
  )

  const optionalEarly = { ...optionalLate, servingStart: "07:30", servingEnd: "08:00", cookCutoff: "06:59" }
  assert.deepEqual(validateMeal(toMealForm(optionalEarly), [lunch, optionalEarly], optionalEarly, standard), {
    cookCutoff: "Mốc nấu 06:59 sớm hơn giờ nhận hàng đợt 1 (07:00).",
  })

  assert.deepEqual(validateMealRemoval([lunch, optionalLate], lunch, standard), [missingBatch2])
})

test("mealServerErrors xử lý lỗi 422 DEFAULT_MEAL_REQUIRED và bỏ qua 422 code khác", () => {
  assert.deepEqual(
    mealServerErrors({
      response: {
        status: 422,
        data: { message: "Bữa mặc định luôn là bữa bắt buộc.", error: { code: "DEFAULT_MEAL_REQUIRED" } },
      },
    }),
    { isRequired: "Bữa mặc định luôn là bữa bắt buộc." },
  )
  assert.deepEqual(
    mealServerErrors({
      response: { status: 422, data: { message: "Lỗi khác", error: { code: "OTHER_CODE" } } },
    }),
    {},
  )
  assert.deepEqual(
    mealServerErrors({
      response: {
        status: 400,
        data: { error: { fields: [{ field: "isRequired", message: "Loại bữa không hợp lệ." }] } },
      },
    }),
    { isRequired: "Loại bữa không hợp lệ." },
  )
})
