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
