import { vietnamToday } from "./lotDates.js";
import { sortSchoolMeals } from "./schoolMeals.js";

const hasClock = (value) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value || "");
const hasPassed = (end, now, date) =>
  now.getTime() > Date.parse(`${date}T${end}:00+07:00`);

export function mealByTime(meals, now = new Date()) {
  const ordered = sortSchoolMeals(meals);
  const date = vietnamToday(now.getTime());
  const meal = ordered.find(({ servingEnd }) => hasClock(servingEnd) && !hasPassed(servingEnd, now, date));
  return (meal ?? ordered.at(-1))?.code ?? null;
}

export function mealWindowBlock(code, meals, now = new Date(), dayMealCodes, date = vietnamToday(now.getTime())) {
  const ordered = sortSchoolMeals(meals);
  const meal = ordered.find((item) => item.code === code);
  if (!meal) return "";
  if (!hasClock(meal.servingStart) || !hasClock(meal.servingEnd))
    return `BGH cần cấu hình giờ bắt đầu chế biến và giờ hoàn thành phân bổ của ${meal.name} trước`;
  if (hasPassed(meal.servingEnd, now, date))
    return `Đã qua giờ hoàn thành phân bổ ${meal.name} (${meal.servingEnd}). Không tạo/bắt đầu mẻ mới`;

  const previous = ordered.findLast((item) =>
    item.sortOrder < meal.sortOrder && (dayMealCodes === undefined || dayMealCodes.includes(item.code)),
  );
  if (!previous) return "";
  if (!hasClock(previous.servingEnd))
    return `BGH cần cấu hình giờ bắt đầu chế biến và giờ hoàn thành phân bổ của ${previous.name} trước`;
  if (!hasPassed(previous.servingEnd, now, date))
    return `${meal.name} mở sau ${previous.servingEnd} (giờ hoàn thành phân bổ ${previous.name})`;
  return "";
}
