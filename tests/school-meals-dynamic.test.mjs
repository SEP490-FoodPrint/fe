import assert from "node:assert/strict"
import test from "node:test"
import {
  buildDishPayload,
  firstActiveMealCode,
  mealTone,
} from "../src/utils/schoolMeals.js"
import { buildDailyMenuMealSections } from "../src/pages/SCHOOL/Traceability/dailyMenuMeals.js"
import { buildApprovalMealRows } from "../src/pages/SCHOOL/MenuApproval/menuApprovalMeals.js"
import {
  getDailyMenuMeals,
  getWeeklyDayMeals,
  hasDailyMealDishes,
} from "../src/utils/publicMeal.js"

const configuredMeals = [
  { code: "AFTERNOON", name: "Bữa xế", sortOrder: 2, isActive: true },
  { code: "LUNCH", name: "Bữa trưa", sortOrder: 1, isActive: true },
  { code: "MEAL_1", name: "Bữa phụ sáng", sortOrder: 3, isActive: true },
  { code: "INACTIVE_MEAL", name: "Bữa ẩn", sortOrder: 0, isActive: false },
]

test("buildDishPayload: dựng body món dùng mealCodes (gồm MEAL_1), không gửi mealType", () => {
  const payload = buildDishPayload({
    name: "  Canh chua cá  ",
    category: "SOUP",
    mealCodes: ["MEAL_1", "LUNCH"],
    description: null,
    standardQuantity: " 150 ",
    standardUnit: "g",
    gradeRecipes: [{ gradeId: "g1", portionQuantity: 100 }],
    lines: [{ ingredientId: "ing1", requiredQuantity: 50, unit: "g", ingredientRole: "MAIN" }],
    activeMeals: configuredMeals.filter(m => m.isActive),
  })

  assert.equal(payload.name, "Canh chua cá")
  assert.deepEqual(payload.mealCodes, ["LUNCH", "MEAL_1"])
  assert.equal("mealType" in payload, false)
  assert.equal(payload.standardQuantity, "150")
})

test("mealTone: chọn tông theo vị trí trong danh sách bữa đã sắp (chẵn primary, lẻ secondary)", () => {
  assert.equal(mealTone("LUNCH", configuredMeals), "primary")
  assert.equal(mealTone("AFTERNOON", configuredMeals), "secondary")
  assert.equal(mealTone("MEAL_1", configuredMeals), "primary")
  assert.equal(mealTone("UNKNOWN", configuredMeals), "primary")
  assert.equal(mealTone("MEAL_1", []), "primary")
})

test("firstActiveMealCode: chọn mã bữa hoạt động đầu tiên theo sortOrder cho sĩ số, rỗng nếu không có bữa", () => {
  assert.equal(firstActiveMealCode(configuredMeals), "LUNCH")
  assert.equal(
    firstActiveMealCode([
      { code: "MEAL_2", sortOrder: 5, isActive: true },
      { code: "MEAL_1", sortOrder: 2, isActive: true },
      { code: "OFF", sortOrder: 1, isActive: false },
    ]),
    "MEAL_1",
  )
  assert.equal(firstActiveMealCode([{ code: "OFF", sortOrder: 1, isActive: false }]), "")
  assert.equal(firstActiveMealCode([]), "")
})

test("đọc mảng meals động (gồm MEAL_1) ở traceability, menu approval và publicMeal", () => {
  const dailyMenu = {
    meals: [
      { mealType: "MEAL_1", mealName: "Bữa phụ sáng", dishes: [{ id: "d3", name: "Sữa hạt" }] },
      { mealType: "LUNCH", mealName: "Bữa trưa", dishes: [{ id: "d1", name: "Cơm gà" }] },
    ],
  }
  const traceSections = buildDailyMenuMealSections(dailyMenu, configuredMeals)
  assert.deepEqual(
    traceSections.map(s => s.mealType),
    ["LUNCH", "MEAL_1"],
  )
  assert.equal(traceSections[1].title, "Bữa phụ sáng")

  const approvalRows = buildApprovalMealRows(
    [{ meals: dailyMenu.meals }],
    configuredMeals,
  )
  assert.deepEqual(
    approvalRows.map(r => r.mealType),
    ["LUNCH", "MEAL_1"],
  )

  assert.equal(hasDailyMealDishes(dailyMenu), true)
  assert.equal(hasDailyMealDishes({ lunch: { dishes: [{ id: "d1" }] } }), false)
  assert.deepEqual(getWeeklyDayMeals({ meals: dailyMenu.meals }).map(m => m.mealType), ["MEAL_1", "LUNCH"])
  assert.deepEqual(getDailyMenuMeals(dailyMenu).map(m => m.mealType), ["MEAL_1", "LUNCH"])
})
