import assert from "node:assert/strict"
import { test } from "node:test"
import {
  gradeMeal,
  mealChain,
  parseMealKey,
} from "../src/services/BlockchainProofService/chainAdapter.js"
import { mealLabel } from "../src/utils/schoolMeals.js"
import {
  getDailyMenuMeals,
  getWeeklyDayMeals,
  hasDailyMealDishes,
} from "../src/utils/publicMeal.js"

test("TC19-43: parseMealKey accepts dynamic uppercase meal codes and rejects lowercase", () => {
  assert.deepEqual(parseMealKey("g1:MEAL_3"), {
    gradeId: "g1",
    mealType: "MEAL_3",
  })
  assert.deepEqual(parseMealKey("none:BREAKFAST_1"), {
    gradeId: null,
    mealType: "BREAKFAST_1",
  })
  assert.throws(() => parseMealKey("g1:meal_3"), /không hợp lệ/)
  assert.throws(() => parseMealKey("g1:"), /không hợp lệ/)
  assert.throws(() => parseMealKey(":MEAL_3"), /không hợp lệ/)
})

test("TC19-43: gradeMeal and mealChain resolve mealLabel from mealName or fall back to code", () => {
  const withName = gradeMeal({
    key: "g1:MEAL_3",
    gradeId: "g1",
    gradeName: "Khối 1",
    mealType: "MEAL_3",
    mealName: "Bữa phụ sáng",
    classCount: 2,
    portions: 60,
    status: "DISTRIBUTED",
  })
  assert.equal(withName.mealLabel, "Bữa phụ sáng")

  const withoutName = gradeMeal({
    key: "g1:MEAL_3",
    gradeId: "g1",
    gradeName: "Khối 1",
    mealType: "MEAL_3",
    mealName: null,
    classCount: 2,
    portions: 60,
    status: "DISTRIBUTED",
  })
  assert.equal(withoutName.mealLabel, "MEAL_3")

  const chain = mealChain({
    mealAllocationId: null,
    date: "2026-11-16",
    intact: true,
    meal: {
      gradeId: "g1",
      gradeName: "Khối 1",
      mealType: "MEAL_3",
      mealName: "Bữa phụ sáng",
      portions: 60,
      status: "DISTRIBUTED",
      classes: [],
    },
    steps: {
      deliveries: [],
      cookingBatches: [],
      retainedSamples: [],
      distribution: { recordId: "r1", date: "2026-11-16" },
    },
    nodes: [],
  })
  assert.equal(chain.meal.mealLabel, "Bữa phụ sáng")
})

test("TC19-44: authority incident/complaint meal label uses API mealName or falls back to mealType code", () => {
  assert.equal(mealLabel("MEAL_3", [], "Bữa phụ sáng"), "Bữa phụ sáng")
  assert.equal(mealLabel("MEAL_3", [], null), "MEAL_3")
  assert.equal(mealLabel("LUNCH", [], ""), "LUNCH")
})

test("TC19-45: public weekly and daily menus preserve backend meals order and names for 3 meals and keep 2-meal compatibility", () => {
  const weeklyDayThreeMeals = {
    dayOfWeek: "Thứ Hai",
    date: "16/11",
    meals: [
      {
        mealType: "BREAKFAST",
        mealName: "Bữa sáng",
        servingStart: "07:00",
        servingEnd: "07:30",
        dishes: [{ id: "d1", name: "Cháo thịt bằm" }],
      },
      {
        mealType: "LUNCH",
        mealName: "Bữa trưa",
        servingStart: "11:00",
        servingEnd: "11:45",
        dishes: [{ id: "d2", name: "Cơm gà" }],
      },
      {
        mealType: "MEAL_3",
        mealName: "Bữa phụ chiều",
        servingStart: "15:00",
        servingEnd: "15:30",
        dishes: [{ id: "d3", name: "Sữa chua" }],
      },
    ],
  }

  const weeklySections = getWeeklyDayMeals(weeklyDayThreeMeals)
  assert.deepEqual(
    weeklySections.map((m) => [m.mealType, m.label, m.dishes[0]?.name]),
    [
      ["BREAKFAST", "Bữa sáng", "Cháo thịt bằm"],
      ["LUNCH", "Bữa trưa", "Cơm gà"],
      ["MEAL_3", "Bữa phụ chiều", "Sữa chua"],
    ],
  )

  const dailyThreeMeals = {
    meals: weeklyDayThreeMeals.meals,
  }
  assert.equal(hasDailyMealDishes(dailyThreeMeals), true)
  const dailySections = getDailyMenuMeals(dailyThreeMeals)
  assert.deepEqual(
    dailySections.map((m) => [m.mealType, m.label, m.dishes[0]?.name]),
    [
      ["BREAKFAST", "Bữa sáng", "Cháo thịt bằm"],
      ["LUNCH", "Bữa trưa", "Cơm gà"],
      ["MEAL_3", "Bữa phụ chiều", "Sữa chua"],
    ],
  )

  // 2-meal shape using `meals` array
  const twoMealsDaily = {
    meals: [
      { mealType: "LUNCH", mealName: "Bữa trưa", dishes: [{ id: "d1", name: "Cơm tấm" }] },
      { mealType: "AFTERNOON", mealName: "Bữa xế", dishes: [{ id: "d2", name: "Sữa tươi" }] },
    ],
  }
  assert.equal(hasDailyMealDishes(twoMealsDaily), true)
  assert.deepEqual(
    getDailyMenuMeals(twoMealsDaily).map((m) => [m.mealType, m.label]),
    [
      ["LUNCH", "Bữa trưa"],
      ["AFTERNOON", "Bữa xế"],
    ],
  )
})
