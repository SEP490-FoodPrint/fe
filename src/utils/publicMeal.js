import { NO_DATA_TEXT } from "../constants/ui.js";
import { mealLabel } from "./schoolMeals.js";

export function getPublicMealData(response) {
  if (!response || response.error) return null;
  const data = response.data;
  if (data === null) return null;
  return data?.data || data || response || null;
}

// Khối mặc định: khối đầu tiên có thực đơn trong tuần (hasMenu từ API /grades),
// nếu không khối nào có thì lấy khối đầu tiên. Trả "" khi trường chưa có khối.
export function pickDefaultGradeId(grades) {
  const list = Array.isArray(grades) ? grades.filter((g) => g?.id) : [];
  return (list.find((g) => g.hasMenu) || list[0])?.id || "";
}

// Trả về true khi lời gọi API thực đơn công khai thất bại (khác với "không có thực đơn").
export function isPublicMealError(response) {
  return Boolean(response?.error);
}

export function hasDailyMealDishes(dailyMeal) {
  if (Array.isArray(dailyMeal?.meals)) {
    return dailyMeal.meals.some((meal) => meal?.dishes?.length > 0);
  }
  return false;
}

function groupDayDishesWithSubstitutes(rows = []) {
  return rows
    .filter((dish) => !dish?.substituteForDishId)
    .map((dish) => {
      const substitutes = rows.filter(
        (sub) => sub?.substituteForDishId === dish?.id,
      );
      // Backend (main) còn trả món thay thế dạng alternativeDish ngay trên món gốc
      if (
        dish?.alternativeDish &&
        !substitutes.some((sub) => sub.id === dish.alternativeDish.id)
      ) {
        substitutes.push(dish.alternativeDish);
      }
      return { ...dish, substitutes };
    });
}

/**
 * Extract ordered meals for a public weekly day card, preferring `day.meals`
 * in the exact order returned by the backend.
 */
export function getWeeklyDayMeals(day) {
  if (!day || !Array.isArray(day.meals)) return [];
  return day.meals
    .filter((entry) => entry?.mealType)
    .map((entry) => ({
      mealType: entry.mealType,
      label: mealLabel(entry.mealType, [], entry.mealName),
      servingStart: entry.servingStart || null,
      servingEnd: entry.servingEnd || null,
      dishes: groupDayDishesWithSubstitutes(
        Array.isArray(entry.dishes) ? entry.dishes : [],
      ),
    }));
}

/**
 * Extract ordered meals for a public daily menu view, preferring `dailyMenu.meals`
 * in the exact order returned by the backend.
 */
export function getDailyMenuMeals(dailyMenu, normalizeDish = (dish) => dish) {
  if (!dailyMenu || !Array.isArray(dailyMenu.meals)) return [];
  return dailyMenu.meals
    .filter((entry) => entry?.mealType)
    .map((entry) => ({
      mealType: entry.mealType,
      label: mealLabel(entry.mealType, [], entry.mealName),
      servingStart: entry.servingStart || null,
      servingEnd: entry.servingEnd || null,
      dishes: (Array.isArray(entry.dishes) ? entry.dishes : []).map(
        normalizeDish,
      ),
    }));
}

export function getSnackItems(snack) {
  if (snack?.items?.length > 0) return snack.items;

  return (snack?.dishes || []).map(dish => {
    const name = dish.name.toLowerCase();
    const isDrink = name.includes("sữa") || name.includes("nước") || name.includes("chè");

    return {
      id: dish.id,
      name: dish.name,
      desc: dish.portion || NO_DATA_TEXT,
      icon: isDrink ? "coffee" : "cake",
    };
  });
}
