import test from "node:test";
import assert from "node:assert/strict";
import {
  isOptionalMeal,
  optionalSchoolMeals,
  applicableMeals,
  mealHasContent,
  daysUsingMeal,
  removeMealFromDays,
  missingMealCodes,
  classMealsForDay,
} from "../src/utils/menuMeals.js";

const MEALS = [
  { id: "id-a", code: "BREAKFAST", name: "Bữa sáng", sortOrder: 1, isActive: true, isRequired: true },
  { id: "id-c", code: "MORNING_SNACK", name: "Phụ sáng", sortOrder: 2, isActive: true, isRequired: false },
  { id: "id-b", code: "LUNCH", name: "Bữa trưa", sortOrder: 3, isActive: true, isRequired: true },
  { id: "id-d", code: "AFTERNOON", name: "Bữa xế", sortOrder: 4, isActive: true, isRequired: false },
  { id: "id-hidden", code: "LATE_SNACK", name: "Bữa tối", sortOrder: 5, isActive: false, isRequired: false },
];

test("isOptionalMeal identifies optional vs required meals", () => {
  assert.equal(isOptionalMeal(MEALS[0]), false);
  assert.equal(isOptionalMeal(MEALS[1]), true);
  assert.equal(isOptionalMeal({ isRequired: undefined }), false);
});

test("optionalSchoolMeals returns only active optional meals in sortOrder", () => {
  const result = optionalSchoolMeals(MEALS);
  assert.deepEqual(
    result.map((m) => m.code),
    ["MORNING_SNACK", "AFTERNOON"],
  );
});

test("applicableMeals returns required meals and selected optional meals in chronological sortOrder", () => {
  assert.deepEqual(
    applicableMeals(MEALS, []).map((m) => m.code),
    ["BREAKFAST", "LUNCH"],
  );
  assert.deepEqual(
    applicableMeals(MEALS, ["id-c"]).map((m) => m.code),
    ["BREAKFAST", "MORNING_SNACK", "LUNCH"],
  );
  assert.deepEqual(
    applicableMeals(MEALS, ["id-d"]).map((m) => m.code),
    ["BREAKFAST", "LUNCH", "AFTERNOON"],
  );
});

test("applicableMeals excludes inactive meals even if selected", () => {
  assert.deepEqual(
    applicableMeals(MEALS, ["id-hidden", "id-c"]).map((m) => m.code),
    ["BREAKFAST", "MORNING_SNACK", "LUNCH"],
  );
});

test("missingMealCodes checks only applicable meals", () => {
  const appWithC = applicableMeals(MEALS, ["id-c"]);
  const appRequiredOnly = applicableMeals(MEALS, []);

  assert.deepEqual(
    missingMealCodes(
      { BREAKFAST: [{ id: "1" }], MORNING_SNACK: [{ id: "2" }], LUNCH: [{ id: "3" }] },
      appWithC,
    ),
    [],
  );
  assert.deepEqual(
    missingMealCodes(
      { BREAKFAST: [{ id: "1" }], LUNCH: [{ id: "3" }] },
      appWithC,
    ),
    ["MORNING_SNACK"],
  );
  assert.deepEqual(
    missingMealCodes(
      { BREAKFAST: [{ id: "1" }], LUNCH: [{ id: "3" }] },
      appRequiredOnly,
    ),
    [],
  );
});

test("daysUsingMeal counts days with dishes or seasonings", () => {
  const weeklyMeals = {
    "2026-12-07": {
      BREAKFAST: [{ id: "1" }],
      MORNING_SNACK: [{ id: "2" }],
      seasoningsByMeal: {},
    },
    "2026-12-08": {
      BREAKFAST: [{ id: "1" }],
      MORNING_SNACK: [],
      seasoningsByMeal: { MORNING_SNACK: [{ id: "s1", name: "Muối" }] },
    },
    "2026-12-09": {
      BREAKFAST: [{ id: "1" }],
      MORNING_SNACK: [],
      seasoningsByMeal: {},
    },
  };

  assert.equal(mealHasContent(weeklyMeals["2026-12-08"], "MORNING_SNACK"), true);
  assert.equal(mealHasContent(weeklyMeals["2026-12-09"], "MORNING_SNACK"), false);
  assert.deepEqual(daysUsingMeal(weeklyMeals, "MORNING_SNACK"), [
    "2026-12-07",
    "2026-12-08",
  ]);
});

test("removeMealFromDays removes meal data from editable days and blocks when non-editable day has content", () => {
  const weeklyMeals = {
    "2026-12-07": {
      BREAKFAST: [{ id: "1" }],
      MORNING_SNACK: [{ id: "2" }],
      seasoningsByMeal: { MORNING_SNACK: [{ id: "s1" }], BREAKFAST: [{ id: "s2" }] },
      portionGroupsByMeal: { MORNING_SNACK: [{ name: "Default" }] },
      substitutesByMeal: { MORNING_SNACK: { "2": { id: "sub" } } },
      mealOrder: ["BREAKFAST", "MORNING_SNACK", "LUNCH"],
    },
    "2026-12-08": {
      BREAKFAST: [{ id: "1" }],
      MORNING_SNACK: [{ id: "3" }],
      seasoningsByMeal: { MORNING_SNACK: [] },
      mealOrder: ["BREAKFAST", "MORNING_SNACK", "LUNCH"],
    },
  };

  // Blocked when past/non-editable day has content
  const blocked = removeMealFromDays(
    weeklyMeals,
    "MORNING_SNACK",
    (dateISO) => dateISO !== "2026-12-07",
  );
  assert.deepEqual(blocked.blockedDates, ["2026-12-07"]);
  assert.deepEqual(blocked.weeklyMeals["2026-12-08"].MORNING_SNACK, [{ id: "3" }]);

  // Removes cleanly when all days with content are editable
  const cleaned = removeMealFromDays(weeklyMeals, "MORNING_SNACK", () => true);
  assert.deepEqual(cleaned.blockedDates, []);
  assert.equal(cleaned.weeklyMeals["2026-12-07"].MORNING_SNACK, undefined);
  assert.equal(cleaned.weeklyMeals["2026-12-07"].seasoningsByMeal.MORNING_SNACK, undefined);
  assert.deepEqual(cleaned.weeklyMeals["2026-12-07"].seasoningsByMeal.BREAKFAST, [{ id: "s2" }]);
  assert.equal(cleaned.weeklyMeals["2026-12-07"].portionGroupsByMeal.MORNING_SNACK, undefined);
  assert.equal(cleaned.weeklyMeals["2026-12-07"].substitutesByMeal.MORNING_SNACK, undefined);
  assert.deepEqual(cleaned.weeklyMeals["2026-12-07"].mealOrder, ["BREAKFAST", "LUNCH"]);
  assert.equal(cleaned.weeklyMeals["2026-12-08"].MORNING_SNACK, undefined);
});

test("classMealsForDay keeps meals with hasMenu or existing submission in original order", () => {
  const list = [
    { type: "a", label: "Bữa A" },
    { type: "b", label: "Bữa B" },
    { type: "c", label: "Bữa C" },
    { type: "d", label: "Bữa D" },
  ];

  assert.deepEqual(
    classMealsForDay(list, {
      a: { hasMenu: true, submission: null },
      b: { hasMenu: true, submission: null },
      c: { hasMenu: true, submission: null },
      d: { hasMenu: false, submission: null },
    }).map((m) => m.type),
    ["a", "b", "c"],
  );

  assert.deepEqual(
    classMealsForDay(list, {
      a: { hasMenu: true, submission: null },
      b: { hasMenu: true, submission: null },
      c: { hasMenu: false, submission: null },
      d: { hasMenu: false, submission: { id: "sub-d", status: "FINALIZED" } },
    }).map((m) => m.type),
    ["a", "b", "d"],
  );

  assert.deepEqual(
    classMealsForDay(list, {
      a: { hasMenu: false, submission: null },
      b: { hasMenu: false, submission: null },
      c: { hasMenu: false, submission: null },
      d: { hasMenu: false, submission: null },
    }),
    [],
  );

  assert.deepEqual(
    classMealsForDay(list, {
      a: { hasMenu: true },
      b: null,
    }).map((m) => m.type),
    ["a"],
  );
  assert.deepEqual(classMealsForDay(list, null), []);
});
