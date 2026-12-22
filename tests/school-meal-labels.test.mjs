import assert from "node:assert/strict";
import test from "node:test";
import {
  activeSchoolMeals,
  mealLabel,
  orderMealCodes,
  sortSchoolMeals,
} from "../src/utils/schoolMeals.js";

const configuredMeals = [
  { id: "m2", code: "AFTERNOON", name: "Bữa xế", sortOrder: 3, isActive: true },
  { id: "m1", code: "LUNCH", name: "Bữa trưa", sortOrder: 2, isActive: true },
  { id: "m3", code: "MEAL_3", name: "Bữa phụ sáng", sortOrder: 1, isActive: true },
  { id: "m4", code: "MEAL_4", name: "Bữa tối", sortOrder: 4, isActive: false },
];

test("TC19-31: mealLabel ưu tiên tên cấu hình -> fallbackName -> chính mã bữa", () => {
  assert.equal(mealLabel("LUNCH", configuredMeals, "Tên cũ"), "Bữa trưa");
  assert.equal(mealLabel("MEAL_3", configuredMeals), "Bữa phụ sáng");
  assert.equal(mealLabel("DELETED_MEAL", configuredMeals, "Bữa đã xóa"), "Bữa đã xóa");
  assert.equal(mealLabel("UNKNOWN_MEAL", configuredMeals), "UNKNOWN_MEAL");
  assert.equal(mealLabel("UNKNOWN_MEAL", configuredMeals, ""), "UNKNOWN_MEAL");
});

test("TC19-31: orderMealCodes sắp theo sortOrder rồi code, mã thiếu xếp cuối theo code", () => {
  const ordered = orderMealCodes(
    ["Z_MISSING", "AFTERNOON", "A_MISSING", "LUNCH", "MEAL_3", "LUNCH"],
    configuredMeals,
  );
  assert.deepEqual(ordered, ["MEAL_3", "LUNCH", "AFTERNOON", "A_MISSING", "Z_MISSING"]);

  const tieMeals = [
    { code: "B_MEAL", name: "B", sortOrder: 1 },
    { code: "A_MEAL", name: "A", sortOrder: 1 },
  ];
  assert.deepEqual(orderMealCodes(["B_MEAL", "A_MEAL"], tieMeals), ["A_MEAL", "B_MEAL"]);
});

test("TC19-31: sortSchoolMeals và activeSchoolMeals không đổi mảng gốc", () => {
  const sorted = sortSchoolMeals(configuredMeals);
  assert.deepEqual(sorted.map((m) => m.code), ["MEAL_3", "LUNCH", "AFTERNOON", "MEAL_4"]);
  assert.deepEqual(activeSchoolMeals(configuredMeals).map((m) => m.code), [
    "MEAL_3",
    "LUNCH",
    "AFTERNOON",
  ]);
  assert.equal(configuredMeals[0].code, "AFTERNOON");
});

test("bữa đã xóa vẫn hiện tên (không hiện mã MEAL_3) cho dữ liệu cũ", async () => {
  const { mealLabel, rememberMealNames } = await import("../src/utils/schoolMeals.js")
  const activeMeals = [{ code: "LUNCH", name: "Bữa trưa", sortOrder: 1 }]
  assert.equal(mealLabel("MEAL_9", activeMeals), "MEAL_9")
  rememberMealNames([
    { code: "LUNCH", name: "Bữa trưa", isDeleted: false },
    { code: "MEAL_9", name: "Bữa phụ sáng", isDeleted: true },
  ])
  assert.equal(mealLabel("MEAL_9", activeMeals), "Bữa phụ sáng")
  // Tên trong danh sách đang dùng và mealName của response vẫn được ưu tiên.
  assert.equal(mealLabel("LUNCH", [{ code: "LUNCH", name: "Bữa chính" }]), "Bữa chính")
  assert.equal(mealLabel("MEAL_9", activeMeals, "Tên từ phản hồi"), "Tên từ phản hồi")
})

test("thực đơn cũ có Bữa sáng đã xóa: Bữa sáng đứng đầu theo giờ phục vụ, thêm lại vẫn đứng đầu", async () => {
  const { orderMealCodes, rememberMealNames } = await import("../src/utils/schoolMeals.js")
  const current = [
    { code: "LUNCH", name: "Bữa trưa", sortOrder: 1, servingStart: "09:30" },
    { code: "AFTERNOON", name: "Bữa xế", sortOrder: 2, servingStart: "13:30" },
  ]
  rememberMealNames([
    ...current,
    { code: "MEAL_3", name: "Bữa sáng", sortOrder: 1, servingStart: "05:45", isDeleted: true },
  ])
  // Bữa sáng đã xóa (chỉ còn trong thực đơn cũ) vẫn đứng trước Trưa, Xế.
  assert.deepEqual(orderMealCodes(["AFTERNOON", "LUNCH", "MEAL_3"], current), ["MEAL_3", "LUNCH", "AFTERNOON"])
  // Thêm lại Bữa sáng (mã mới) cũng đứng đầu.
  const readded = [{ code: "MEAL_4", name: "Bữa sáng", sortOrder: 1, servingStart: "06:00" }, ...current]
  assert.deepEqual(orderMealCodes(["LUNCH", "MEAL_4", "MEAL_3"], readded), ["MEAL_3", "MEAL_4", "LUNCH"])
  // Không có giờ phục vụ: giữ thứ tự sortOrder như cũ.
  assert.deepEqual(
    orderMealCodes(["B", "A"], [{ code: "A", sortOrder: 2 }, { code: "B", sortOrder: 1 }]),
    ["B", "A"],
  )
})
