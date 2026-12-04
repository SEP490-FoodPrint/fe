/**
 * Shared helpers for dynamic school meals (`SchoolMeal` configuration).
 */

/**
 * Sort school meals by `sortOrder` ascending, then by `code` ascending.
 * Does not mutate the input array.
 */
export function sortSchoolMeals(meals = []) {
  if (!Array.isArray(meals)) return [];
  return [...meals].sort((a, b) => {
    const orderA = Number.isFinite(Number(a?.sortOrder))
      ? Number(a.sortOrder)
      : Number.MAX_SAFE_INTEGER;
    const orderB = Number.isFinite(Number(b?.sortOrder))
      ? Number(b.sortOrder)
      : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return String(a?.code || "").localeCompare(String(b?.code || ""));
  });
}

/**
 * Return active school meals sorted by `sortOrder`, then `code`.
 */
export function activeSchoolMeals(meals = []) {
  if (!Array.isArray(meals)) return [];
  return sortSchoolMeals(meals.filter((meal) => meal && meal.isActive !== false));
}

/**
 * Resolve display label for a meal code:
 * configured meal `name` -> `fallbackName` (e.g. `mealName` from response) -> `code`.
 */
export function mealLabel(code, meals = [], fallbackName = "") {
  if (!code) return fallbackName || "";
  const matched = Array.isArray(meals)
    ? meals.find((meal) => meal?.code === code)
    : null;
  if (matched?.name) return matched.name;
  if (fallbackName) return fallbackName;
  return String(code);
}

/**
 * Order meal codes: configured meals first by (`sortOrder`, `code`),
 * unconfigured codes at the end sorted by `code`.
 */
export function orderMealCodes(codes = [], meals = []) {
  const uniqueCodes = [...new Set((codes || []).filter(Boolean))];
  const configured = new Map();
  if (Array.isArray(meals)) {
    for (const meal of meals) {
      if (meal?.code && !configured.has(meal.code)) {
        configured.set(meal.code, meal);
      }
    }
  }

  return uniqueCodes.sort((codeA, codeB) => {
    const mealA = configured.get(codeA);
    const mealB = configured.get(codeB);
    if (mealA && mealB) {
      const orderA = Number.isFinite(Number(mealA.sortOrder))
        ? Number(mealA.sortOrder)
        : Number.MAX_SAFE_INTEGER;
      const orderB = Number.isFinite(Number(mealB.sortOrder))
        ? Number(mealB.sortOrder)
        : Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return String(codeA).localeCompare(String(codeB));
    }
    if (mealA) return -1;
    if (mealB) return 1;
    return String(codeA).localeCompare(String(codeB));
  });
}
