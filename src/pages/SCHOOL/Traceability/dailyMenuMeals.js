import { mealLabel, orderMealCodes } from "../../../utils/schoolMeals.js";

/**
 * Extract ordered meal sections from `dailyMenu` (preferring `dailyMenu.meals`).
 */
export function buildDailyMenuMealSections(dailyMenu, schoolMeals = []) {
  if (!dailyMenu) return [];

  let entries = [];
  if (Array.isArray(dailyMenu.meals)) {
    entries = dailyMenu.meals
      .filter((entry) => entry?.mealType)
      .map((entry) => ({
        mealType: entry.mealType,
        mealName: entry.mealName || "",
        dishes: Array.isArray(entry.dishes) ? entry.dishes : [],
      }));
  } else {
    if (dailyMenu.lunch) {
      entries.push({
        mealType: "LUNCH",
        mealName: dailyMenu.lunch.mealName || "",
        dishes: Array.isArray(dailyMenu.lunch.dishes)
          ? dailyMenu.lunch.dishes
          : [],
      });
    }
    if (dailyMenu.snack) {
      entries.push({
        mealType: "AFTERNOON",
        mealName: dailyMenu.snack.mealName || "",
        dishes: Array.isArray(dailyMenu.snack.dishes)
          ? dailyMenu.snack.dishes
          : [],
      });
    }
  }

  const byCode = new Map(entries.map((entry) => [entry.mealType, entry]));
  const orderedCodes =
    Array.isArray(schoolMeals) && schoolMeals.length > 0
      ? orderMealCodes(
          entries.map((entry) => entry.mealType),
          schoolMeals,
        )
      : entries.map((entry) => entry.mealType);

  return orderedCodes
    .map((code) => {
      const entry = byCode.get(code);
      if (!entry || entry.dishes.length === 0) return null;
      return {
        mealType: code,
        title: mealLabel(code, schoolMeals, entry.mealName),
        dishes: entry.dishes,
      };
    })
    .filter(Boolean);
}

export function firstDishOfMenu(menu, schoolMeals = []) {
  const sections = buildDailyMenuMealSections(menu, schoolMeals);
  for (const sec of sections) {
    if (sec.dishes.length > 0) {
      return { mealType: sec.mealType, dishId: sec.dishes[0].id };
    }
  }
  return { mealType: "", dishId: "" };
}

export function menuHasDish(menu, mealType, dishId) {
  if (!menu || !mealType || !dishId) return false;
  const sections = buildDailyMenuMealSections(menu);
  const found = sections.find((sec) => sec.mealType === mealType);
  return Boolean(found && found.dishes.some((d) => d.id === dishId));
}
