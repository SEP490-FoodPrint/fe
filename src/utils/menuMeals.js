import { sortSchoolMeals } from "./schoolMeals.js";

/**
 * Return true if the school meal is optional (`isRequired === false`).
 */
export function isOptionalMeal(meal) {
  return Boolean(meal && meal.isRequired === false);
}

/**
 * Return active optional school meals sorted by `sortOrder`, then `code`.
 */
export function optionalSchoolMeals(meals = []) {
  if (!Array.isArray(meals)) return [];
  return sortSchoolMeals(
    meals.filter((meal) => meal && meal.isActive !== false && isOptionalMeal(meal)),
  );
}

/**
 * Return active meals applicable to a menu: all required active meals plus
 * active optional meals whose `id` is in `optionalMealIds`, sorted by `sortOrder`.
 */
export function applicableMeals(meals = [], optionalMealIds = []) {
  if (!Array.isArray(meals)) return [];
  const selectedIds = new Set(
    Array.isArray(optionalMealIds) ? optionalMealIds.filter(Boolean) : [],
  );
  return sortSchoolMeals(
    meals.filter(
      (meal) =>
        meal &&
        meal.isActive !== false &&
        (!isOptionalMeal(meal) || (meal.id && selectedIds.has(meal.id))),
    ),
  );
}

/**
 * Return true if `day` has any dishes or seasonings for `code`.
 */
export function mealHasContent(day, code) {
  if (!day || !code) return false;
  const hasDishes =
    (Array.isArray(day[code]) && day[code].length > 0) ||
    (Array.isArray(day.meals?.[code]?.dishes) && day.meals[code].dishes.length > 0);
  const hasSeasonings =
    Array.isArray(day.seasoningsByMeal?.[code]) &&
    day.seasoningsByMeal[code].length > 0;
  return hasDishes || hasSeasonings;
}

/**
 * Return list of `dateISO` keys in `weeklyMeals` that have content for `code`.
 */
export function daysUsingMeal(weeklyMeals = {}, code) {
  if (!weeklyMeals || !code) return [];
  return Object.entries(weeklyMeals)
    .filter(([, day]) => mealHasContent(day, code))
    .map(([dateISO]) => dateISO);
}

/**
 * Remove a meal's dishes, seasonings, portion groups, substitutes, and `mealOrder`
 * entry from editable days. If any non-editable day has content for `code`,
 * nothing is removed and those dates are returned in `blockedDates`.
 */
export function removeMealFromDays(
  weeklyMeals = {},
  code,
  isEditableDay = () => true,
) {
  if (!weeklyMeals || !code) {
    return { weeklyMeals: weeklyMeals || {}, blockedDates: [] };
  }

  const entries = Object.entries(weeklyMeals);
  const blockedDates = entries
    .filter(
      ([dateISO, day]) =>
        mealHasContent(day, code) && !isEditableDay(dateISO, day),
    )
    .map(([dateISO]) => dateISO);

  if (blockedDates.length > 0) {
    return { weeklyMeals, blockedDates };
  }

  const nextWeeklyMeals = {};
  for (const [dateISO, day] of entries) {
    if (!day || !isEditableDay(dateISO, day)) {
      nextWeeklyMeals[dateISO] = day;
      continue;
    }

    const nextDay = { ...day };
    delete nextDay[code];

    if (nextDay.meals && typeof nextDay.meals === "object") {
      const nextMeals = { ...nextDay.meals };
      delete nextMeals[code];
      nextDay.meals = nextMeals;
    }

    if (nextDay.seasoningsByMeal && typeof nextDay.seasoningsByMeal === "object") {
      const nextSeasoningsByMeal = { ...nextDay.seasoningsByMeal };
      delete nextSeasoningsByMeal[code];
      nextDay.seasoningsByMeal = nextSeasoningsByMeal;
    }

    if (
      nextDay.portionGroupsByMeal &&
      typeof nextDay.portionGroupsByMeal === "object"
    ) {
      const nextPortionGroups = { ...nextDay.portionGroupsByMeal };
      delete nextPortionGroups[code];
      nextDay.portionGroupsByMeal = nextPortionGroups;
    }

    if (
      nextDay.substitutesByMeal &&
      typeof nextDay.substitutesByMeal === "object"
    ) {
      const nextSubstitutes = { ...nextDay.substitutesByMeal };
      delete nextSubstitutes[code];
      nextDay.substitutesByMeal = nextSubstitutes;
    }

    if (Array.isArray(nextDay.mealOrder)) {
      nextDay.mealOrder = nextDay.mealOrder.filter((item) => item !== code);
    }

    nextWeeklyMeals[dateISO] = nextDay;
  }

  return { weeklyMeals: nextWeeklyMeals, blockedDates: [] };
}

/**
 * Return applicable meal codes that have no dishes on `day`.
 */
export function missingMealCodes(day, applicable = []) {
  if (!Array.isArray(applicable)) return [];
  return applicable
    .map((meal) => (typeof meal === "string" ? meal : meal?.code))
    .filter(Boolean)
    .filter(
      (code) =>
        !(Array.isArray(day?.[code]) && day[code].length > 0) &&
        !(Array.isArray(day?.meals?.[code]?.dishes) && day.meals[code].dishes.length > 0),
    );
}

/**
 * Filter `mealList` for a class on a day, keeping meals that either have an
 * approved menu (`hasMenu === true`) or already have a `submission` so
 * previously reported data is never hidden. Preserves the order of `mealList`.
 */
export function classMealsForDay(mealList = [], contexts = {}) {
  if (!Array.isArray(mealList) || !contexts || typeof contexts !== "object") {
    return [];
  }
  return mealList.filter((meal) => {
    const key = typeof meal === "string" ? meal : meal?.type ?? meal?.code;
    if (!key) return false;
    const ctx = contexts[key];
    if (!ctx) return false;
    return ctx.hasMenu === true || Boolean(ctx.submission);
  });
}
