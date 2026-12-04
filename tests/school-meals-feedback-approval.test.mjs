import assert from "node:assert/strict"
import test from "node:test"
import {
  getClassComplaintMeals,
  isComplaintMealEligible,
} from "../src/pages/SCHOOL/MealComplaints/labels.js"
import { buildApprovalMealRows } from "../src/pages/SCHOOL/MenuApproval/menuApprovalMeals.js"
import {
  buildSampleMealFilterOptions,
  formatDayMealCounts,
} from "../src/pages/SCHOOL/KitchenCooking/KitchenSamples/mealHelper.js"
import { buildBlockchainSteps } from "../src/pages/SCHOOL/MealTraceability/component/traceabilityBlockchainAdapter.js"
import { buildDailyMenuMealSections } from "../src/pages/SCHOOL/Traceability/dailyMenuMeals.js"
import { mealLabel } from "../src/utils/schoolMeals.js"

const SCHOOL_MEALS_3 = [
  { id: "m3", code: "MEAL_3", name: "Bữa phụ sáng", sortOrder: 1, isActive: true },
  { id: "m1", code: "LUNCH", name: "Bữa trưa", sortOrder: 2, isActive: true },
  { id: "m2", code: "AFTERNOON", name: "Bữa xế", sortOrder: 3, isActive: true },
]

test("TC19-35: feedback meals list follows school config order and blocks non-complainable MEAL_3", () => {
  const classOption = {
    classId: "class-1a",
    className: "1A",
    lunch: { dailyMealPortionId: "portion-lunch", canComplain: true },
    afternoon: { dailyMealPortionId: "portion-afternoon", canComplain: true },
    meals: [
      {
        mealType: "LUNCH",
        mealName: "Bữa trưa",
        dailyMealPortionId: "portion-lunch",
        canComplain: true,
      },
      {
        mealType: "AFTERNOON",
        mealName: "Bữa xế",
        dailyMealPortionId: "portion-afternoon",
        canComplain: true,
      },
      {
        mealType: "MEAL_3",
        mealName: "Bữa phụ sáng",
        dailyMealPortionId: "portion-meal3",
        canComplain: false,
      },
    ],
  }

  const ordered = getClassComplaintMeals(classOption, SCHOOL_MEALS_3)
  assert.deepEqual(
    ordered.map((m) => ({
      mealType: m.mealType,
      label: m.label,
      canComplain: m.canComplain,
    })),
    [
      { mealType: "MEAL_3", label: "Bữa phụ sáng", canComplain: false },
      { mealType: "LUNCH", label: "Bữa trưa", canComplain: true },
      { mealType: "AFTERNOON", label: "Bữa xế", canComplain: true },
    ],
  )

  assert.equal(
    isComplaintMealEligible(classOption, "portion-meal3", SCHOOL_MEALS_3),
    false,
  )
  assert.equal(
    isComplaintMealEligible(classOption, "portion-lunch", SCHOOL_MEALS_3),
    true,
  )
})

test("TC19-36: menu approval renders 3 meals in order and preserves 2-meal behavior", () => {
  const daysThreeMeals = [
    {
      id: "day-1",
      date: "2026-12-07",
      shortLabel: "T2",
      lunch: [{ id: "d1", name: "Cơm gà" }],
      snack: [{ id: "d2", name: "Sữa tươi" }],
      meals: [
        {
          mealType: "MEAL_3",
          mealName: "Bữa phụ sáng",
          dishes: [{ id: "d3", name: "Bánh mì" }],
        },
        {
          mealType: "LUNCH",
          mealName: "Bữa trưa",
          dishes: [{ id: "d1", name: "Cơm gà" }],
        },
        {
          mealType: "AFTERNOON",
          mealName: "Bữa xế",
          dishes: [{ id: "d2", name: "Sữa tươi" }],
        },
      ],
    },
  ]

  const rows3 = buildApprovalMealRows(daysThreeMeals, SCHOOL_MEALS_3)
  assert.deepEqual(
    rows3.map((r) => ({ mealType: r.mealType, label: r.label, count: r.dishesByDay[0].length })),
    [
      { mealType: "MEAL_3", label: "Bữa phụ sáng", count: 1 },
      { mealType: "LUNCH", label: "Bữa trưa", count: 1 },
      { mealType: "AFTERNOON", label: "Bữa xế", count: 1 },
    ],
  )
  assert.equal(rows3[0].dishesByDay[0][0].name, "Bánh mì")

  const daysTwoMeals = [
    {
      id: "day-2",
      date: "2026-12-08",
      shortLabel: "T3",
      lunch: [{ id: "d4", name: "Cá kho" }],
      snack: [{ id: "d5", name: "Chè đậu" }],
      meals: [
        { mealType: "LUNCH", mealName: "Bữa trưa", dishes: [{ id: "d4", name: "Cá kho" }] },
        { mealType: "AFTERNOON", mealName: "Bữa xế", dishes: [{ id: "d5", name: "Chè đậu" }] },
      ],
    },
  ]

  const rows2 = buildApprovalMealRows(daysTwoMeals, SCHOOL_MEALS_3.slice(1))
  assert.deepEqual(
    rows2.map((r) => ({ mealType: r.mealType, label: r.label, dish: r.dishesByDay[0][0].name })),
    [
      { mealType: "LUNCH", label: "Bữa trưa", dish: "Cá kho" },
      { mealType: "AFTERNOON", label: "Bữa xế", dish: "Chè đậu" },
    ],
  )
})

test("TC19-37: sample and traceability meal labels resolve configured name or raw code without hardcoding", () => {
  assert.equal(mealLabel("MEAL_3", SCHOOL_MEALS_3), "Bữa phụ sáng")
  assert.equal(mealLabel("MEAL_3", []), "MEAL_3")

  const filterOpts = buildSampleMealFilterOptions(
    ["LUNCH", "MEAL_3"],
    SCHOOL_MEALS_3,
    SCHOOL_MEALS_3,
  )
  assert.deepEqual(filterOpts, [
    { value: "MEAL_3", label: "Bữa phụ sáng" },
    { value: "LUNCH", label: "Bữa trưa" },
    { value: "AFTERNOON", label: "Bữa xế" },
  ])
  assert.equal(
    formatDayMealCounts({ LUNCH: 2, MEAL_3: 1 }, SCHOOL_MEALS_3),
    "1 Bữa phụ sáng · 2 Bữa trưa",
  )

  const tracePayload = {
    grade: { id: "g1", name: "Khối 1" },
    meal: { mealType: "MEAL_3", mealDate: "2026-12-07" },
    blockchainProof: { nodes: [] },
  }
  const stepsWithMeals = buildBlockchainSteps(tracePayload, null, SCHOOL_MEALS_3)
  assert.equal(stepsWithMeals[4].subtitle, "Bữa phụ sáng · Khối 1")

  const stepsWithoutMeals = buildBlockchainSteps(tracePayload, null, [])
  assert.equal(stepsWithoutMeals[4].subtitle, "MEAL_3 · Khối 1")

  const sidebarSections = buildDailyMenuMealSections(
    {
      meals: [
        { mealType: "MEAL_3", dishes: [{ id: "d3", name: "Bánh mì" }] },
        { mealType: "LUNCH", dishes: [{ id: "d1", name: "Cơm gà" }] },
      ],
    },
    [],
  )
  assert.deepEqual(
    sidebarSections.map((s) => ({ mealType: s.mealType, title: s.title })),
    [
      { mealType: "MEAL_3", title: "MEAL_3" },
      { mealType: "LUNCH", title: "LUNCH" },
    ],
  )
})
