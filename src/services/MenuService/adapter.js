import { hasMenuScope, menuScopeLabel } from "./scope.js";
import { firstActiveMealCode, mealLabel, orderMealCodes } from "../../utils/schoolMeals.js";

/**
 * Adapter module: Chuẩn hóa dữ liệu giữa Backend Prisma Schema và Giao diện Frontend
 * Giúp các View (MenuPlanning, MenuDetail, CreateMenu, EditMenu) hoạt động trơn tru
 * với dữ liệu thực từ Azure PostgreSQL cũng như API.
 */

/**
 * Định dạng ngày ISO -> DD/MM/YYYY
 */
export function formatDateVN(dateInput) {
  if (!dateInput) return "";
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Định dạng ngày DD/MM/YYYY -> ISO (YYYY-MM-DDTHH:mm:ss.sssZ)
 */
export function parseDateVNToISO(vnDateStr) {
  if (!vnDateStr) return new Date().toISOString().slice(0, 10);
  if (vnDateStr.includes("T")) return vnDateStr.slice(0, 10);
  const parts = vnDateStr.split("/");
  if (parts.length === 3) {
    const d = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const y = parseInt(parts[2], 10);
    return new Date(Date.UTC(y, m, d, 0, 0, 0)).toISOString().slice(0, 10);
  }
  return new Date(vnDateStr).toISOString().slice(0, 10);
}

/**
 * Xác định tuần so với hiện tại ('current', 'next', 'prev')
 */

export const SCHOOL_DAY_LABELS = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

export function getISOWeekNumber(date) {
  const d = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function getDateOfISOWeek(w, y) {
  const simple = new Date(Date.UTC(y, 0, 1 + (w - 1) * 7));
  const dow = simple.getUTCDay();
  const ISOweekStart = new Date(simple);
  if (dow <= 4) {
    if (dow === 0) ISOweekStart.setUTCDate(simple.getUTCDate() - 6);
    else ISOweekStart.setUTCDate(simple.getUTCDate() - dow + 1);
  } else {
    ISOweekStart.setUTCDate(simple.getUTCDate() + (8 - dow));
  }
  return ISOweekStart;
}

export function getWeeksOfYear(year) {
  const weeks = [];
  const p = (y) => (y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400)) % 7;
  const numWeeks = (p(year) === 4 || p(year - 1) === 3) ? 53 : 52;
  const pad = (n) => String(n).padStart(2, "0");

  for (let w = 1; w <= numWeeks; w++) {
    const monday = getDateOfISOWeek(w, year);
    const friday = new Date(monday);
    friday.setUTCDate(friday.getUTCDate() + 4);
    const mStr = `${pad(monday.getUTCDate())}/${pad(monday.getUTCMonth() + 1)}`;
    const fStr = `${pad(friday.getUTCDate())}/${pad(friday.getUTCMonth() + 1)}`;
    weeks.push({
      weekNumber: w,
      year,
      startDate: monday,
      fridayDate: friday,
      label: `Tuần ${w} (${mStr} – ${fStr}/${year})`,
      shortLabel: `Tuần ${w}`,
      dateRangeLabel: `${mStr} – ${fStr}/${year}`,
      startVN: mStr,
      endVN: fStr,
    });
  }
  return weeks;
}

/**
 * Cấu hình năm học toàn trường & ngày nghỉ do BGH thiết lập
 * Bám sát DB PostgreSQL FoodPrint v5.4: bảng `foodprint.school_academic_years`
 * (id, school_id, academic_year, start_date, end_date, holidays JSONB)
 */
export function getWeeksOfAcademicYear(academicYearConfig) {
  if (!academicYearConfig || !academicYearConfig.startDate || !academicYearConfig.endDate) {
    return [];
  }

  const pad = (n) => String(n).padStart(2, "0");
  const weeks = [];

  const startParts = academicYearConfig.startDate.split("-").map(Number);
  const endParts = academicYearConfig.endDate.split("-").map(Number);

  let currentMonday = new Date(Date.UTC(startParts[0], startParts[1] - 1, startParts[2]));
  const dayOfWeek = currentMonday.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  currentMonday.setUTCDate(currentMonday.getUTCDate() + diffToMonday);

  const endLimit = new Date(Date.UTC(endParts[0], endParts[1] - 1, endParts[2]));
  const endDow = endLimit.getUTCDay();
  if (endDow !== 5) {
    const diffToFriday = endDow === 0 ? -2 : (5 - endDow);
    endLimit.setUTCDate(endLimit.getUTCDate() + diffToFriday);
  }

  const now = new Date();
  const currentWeekISO = getISOWeekNumber(now);
  const currentYearNum = now.getFullYear();

  let weekIndex = 1;

  while (currentMonday <= endLimit) {
    const monday = new Date(currentMonday);
    const friday = new Date(currentMonday);
    friday.setUTCDate(friday.getUTCDate() + 4);

    const mStr = `${pad(monday.getUTCDate())}/${pad(monday.getUTCMonth() + 1)}`;
    const fStr = `${pad(friday.getUTCDate())}/${pad(friday.getUTCMonth() + 1)}`;
    const mYear = monday.getUTCFullYear();
    const fYear = friday.getUTCFullYear();
    const yearDisplay = mYear === fYear ? String(mYear) : `${mYear}–${fYear}`;

    const isoWeek = getISOWeekNumber(monday);
    const isThisWeek = (isoWeek === currentWeekISO && mYear === currentYearNum);

    const mondayISO = `${monday.getUTCFullYear()}-${pad(monday.getUTCMonth() + 1)}-${pad(monday.getUTCDate())}`;
    const fridayISO = `${friday.getUTCFullYear()}-${pad(friday.getUTCMonth() + 1)}-${pad(friday.getUTCDate())}`;

    weeks.push({
      weekIndex,
      isoWeek,
      weekNumber: isoWeek,
      year: mYear,
      startDate: monday,
      fridayDate: friday,
      startDateISO: mondayISO,
      endDateISO: fridayISO,
      startVN: mStr,
      endVN: fStr,
      isCurrentWeek: isThisWeek,
      label: isThisWeek
        ? `Tuần ${weekIndex} (${mStr} – ${fStr}/${yearDisplay}) — Tuần này`
        : `Tuần ${weekIndex} (${mStr} – ${fStr}/${yearDisplay})`,
      shortLabel: `Tuần ${weekIndex}`,
      key: `AYW_${weekIndex}_${mYear}_${isoWeek}`,
    });

    currentMonday.setUTCDate(currentMonday.getUTCDate() + 7);
    weekIndex++;
  }

  return weeks;
}

export function getMenuDateObj(menu) {
  if (!menu) return new Date();
  if (menu.rawDate) {
    const parts = menu.rawDate.split("-");
    if (parts.length === 3) {
      return new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
    }
  }
  if (menu.date) {
    const parts = menu.date.split("/");
    if (parts.length === 3) {
      return new Date(Date.UTC(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10)));
    }
  }
  return new Date();
}

export function getMenuYear(menu) {
  return getMenuDateObj(menu).getUTCFullYear();
}

export function getMenuISOWeek(menu) {
  return getISOWeekNumber(getMenuDateObj(menu));
}

export function getSchoolMonday(date) {
  const d = new Date(date);
  const day = d.getDay() === 0 ? 7 : d.getDay();
  d.setDate(d.getDate() - day + 1);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function parseDateToDateObj(input) {
  if (!input) return new Date();
  if (input instanceof Date) return input;
  if (typeof input === "string") {
    if (input.includes("/")) {
      const parts = input.split("/");
      if (parts.length === 3) {
        return new Date(
          parseInt(parts[2], 10),
          parseInt(parts[1], 10) - 1,
          parseInt(parts[0], 10),
        );
      }
    }
    return new Date(input);
  }
  return new Date();
}

export function getSchoolWeekScheduleFromDate(dateInput) {
  const dateObj = parseDateToDateObj(dateInput);
  const monday = getSchoolMonday(dateObj);
  const weekNumber = getISOWeekNumber(monday);

  const schoolDays = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const pad = (n) => String(n).padStart(2, "0");
    const dateVN = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    const dateISO = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    schoolDays.push({
      dateVN,
      dateISO,
      dayOfWeek: i + 1,
      dayLabel: SCHOOL_DAY_LABELS[i + 1],
      isSchoolDay: true,
      dayIndexLabel: `T${i + 2}`,
    });
  }

  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  const pad = (n) => String(n).padStart(2, "0");
  const startVN = `${pad(monday.getDate())}/${pad(monday.getMonth() + 1)}`;
  const endVN = `${pad(friday.getDate())}/${pad(friday.getMonth() + 1)}/${friday.getFullYear()}`;

  const targetDay = dateObj.getDay();
  const isWeekend = targetDay === 0 || targetDay === 6;

  return {
    dateVN: `${pad(dateObj.getDate())}/${pad(dateObj.getMonth() + 1)}/${dateObj.getFullYear()}`,
    dateISO: `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`,
    dayOfWeek: targetDay === 0 ? 7 : targetDay,
    dayLabel: SCHOOL_DAY_LABELS[targetDay],
    isWeekend,
    isSchoolDay: !isWeekend,
    weekNumber,
    weekRangeLabel: `Tuần ${weekNumber} (T2 ${startVN} – T6 ${endVN})`,
    dayIndexLabel: targetDay >= 1 && targetDay <= 5 ? `T${targetDay + 1}` : (targetDay === 6 ? "T7" : "CN"),
    schoolDays,
  };
}

export function getWeekRelative(dateInput) {
  const target = new Date(dateInput);
  if (isNaN(target.getTime())) return "current";

  const now = new Date();
  const startOfWeek = new Date(now);
  const currentDay = now.getDay() === 0 ? 7 : now.getDay();
  startOfWeek.setDate(now.getDate() - currentDay + 1);
  startOfWeek.setHours(0, 0, 0, 0);

  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);

  if (target < startOfWeek) return "prev";
  if (target > endOfWeek) return "next";
  return "current";
}

/**
 * Chuyển trạng thái Backend sang FE
 * Backend: DRAFT, PENDING_APPROVAL, REVISION_REQUIRED, APPROVED
 * FE: DRAFT, PENDING_APPROVAL, REVISION_REQUESTED, APPROVED
 */
export function normalizeStatus(status) {
  if (!status) return "DRAFT";
  if (status === "REVISION_REQUIRED") return "REVISION_REQUESTED";
  return status;
}

export function getStatusLabel(status) {
  const norm = normalizeStatus(status);
  switch (norm) {
    case "APPROVED":
      return "Đã duyệt";
    case "PENDING_APPROVAL":
      return "Chờ BGH duyệt";
    case "REVISION_REQUESTED":
      return "Yêu cầu chỉnh sửa";
    case "DRAFT":
    default:
      return "Bản nháp";
  }
}

export function getDishAllergyState(dish, check) {
  const ingredientIds = dish.ingredientIds || dish.ingredientStandards?.map((line) => line.ingredientId) || [];
  if (!ingredientIds.length) {
    return { status: "unknown", label: "Chưa đủ dữ liệu", description: "Chưa có danh sách nguyên liệu để đối soát." };
  }
  if (check.status === "loading") {
    return { status: "loading", label: "Đang đối soát", description: "Đang đối chiếu hồ sơ dị ứng của các lớp." };
  }
  if (check.status !== "ready") {
    return { status: "unknown", label: "Chưa đối soát", description: "Chưa lấy được kết quả đối chiếu hồ sơ dị ứng." };
  }

  const conflicts = check.conflicts.filter((line) => ingredientIds.includes(line.ingredientId));
  if (conflicts.length) {
    return {
      status: "conflict",
      label: "Có cảnh báo dị ứng",
      description: [...new Set(conflicts.map((line) => line.ingredientName).filter(Boolean))].join(", "),
      classes: [...new Set(conflicts.flatMap((line) => (line.affectedClasses || []).map((group) => group.className)).filter(Boolean))],
    };
  }
  if (ingredientIds.some((id) => !check.ingredientIds.includes(id))) {
    return { status: "unknown", label: "Chưa đủ dữ liệu", description: "Chưa đối soát được đầy đủ nguyên liệu của món." };
  }
  return { status: "clear", label: "Chưa ghi nhận dị ứng", description: "" };
}

/**
 * Biến đổi một Tuần thực đơn (WeeklyMenu từ Backend) thành danh sách các ca ăn
 * hiển thị trong bảng MenuListTable
 */
function selectedGroupDish(day, group) {
  if (!group || !day) return null;
  const defaultGroup = (day.portionGroups || []).find(
    (g) => g.isDefault && g.mealType === group.mealType
  );
  const defaultDishIds = new Set(
    (defaultGroup?.dishes || []).map((d) => d.dishId)
  );

  // Món thay thế nằm trong nhóm riêng mà không thuộc nhóm mặc định
  const subGroupDish = (group.dishes || []).find(
    (d) => !defaultDishIds.has(d.dishId)
  );
  // Nhóm chỉ bớt món (kiêng) thì không có món thay thế; không được đoán bằng món đầu nhóm.
  if (!subGroupDish) return null;
  const targetDishId = subGroupDish.dishId;

  // Xác định món gốc bị thay thế trong nhóm mặc định
  const subDishIds = new Set((group.dishes || []).map((d) => d.dishId));
  const replacedDish = (defaultGroup?.dishes || []).find(
    (d) => !subDishIds.has(d.dishId)
  );
  const substituteForDishId = replacedDish?.dishId || null;

  const chosen = (day.menuDayDishes || []).find(
    (row) => row.mealType === group.mealType && row.dishId === targetDishId
  );
  if (!chosen) return null;
  return {
    dishId: chosen.dishId,
    id: chosen.dishId,
    substituteForDishId,
    name: chosen.Dish?.name || "",
    category: chosen.Dish?.category ?? null,
    categoryLabel: chosen.Dish?.categoryLabel ?? null,
    qty: chosen.ingredients?.[0]
      ? `${chosen.ingredients[0].quantityPerPortion}${chosen.ingredients[0].unit}`
      : "",
    ingredients: (chosen.ingredients || [])
      .map((line) => line.ingredient?.name)
      .filter(Boolean),
    ingredientIds: (chosen.ingredients || []).map((line) => line.ingredientId),
    ingredientDetails: (chosen.ingredients || []).map((line) => ({
      id: line.ingredientId,
      name: line.ingredient?.name || "",
      category:
        line.ingredient?.ingredientCategory?.categoryName ||
        line.ingredient?.category ||
        "Nguyên liệu",
      quantityPerPortion:
        line.quantityPerPortion != null ? Number(line.quantityPerPortion) : null,
      unit: line.unit || line.ingredient?.defaultUnit || "g",
    })),
    ingredientStandards: (chosen.ingredients || []).map((line) => ({
      ingredientId: line.ingredientId,
      quantityPerPortion: String(line.quantityPerPortion),
      unit: line.unit,
    })),
  };
}

function groupMenuCardDishes(day, mealType, dishes) {
  const groups = (day.portionGroups || []).filter(group => group.mealType === mealType);
  const regularGroup = groups.find(group => group.isDefault);
  const regularIds = new Set((regularGroup?.dishes || []).map(dish => dish.dishId));
  const dishIds = new Set(dishes.map(dish => dish.id));
  const substitutesByDish = new Map();
  const substituteIds = new Set();
  const excludedByDish = new Map();

  for (const group of groups) {
    if (group.isDefault || !group.dishes?.length || !regularIds.size) continue;
    const groupIds = new Set(group.dishes.map(dish => dish.dishId));
    const removed = [...regularIds].filter(id => !groupIds.has(id));
    const added = [...groupIds].filter(id => !regularIds.has(id));
    // Nhóm chỉ kiêng: bớt món mà không thêm món thay thế.
    if (!added.length) {
      for (const id of removed) {
        if (!dishIds.has(id)) continue;
        excludedByDish.set(id, [...(excludedByDish.get(id) || []), group.name]);
      }
      continue;
    }
    // The group identifies a replacement only when exactly one dish was swapped.
    if (removed.length !== 1 || added.length !== 1 ||
      !dishIds.has(removed[0]) || !dishIds.has(added[0])) continue;

    const substitute = selectedGroupDish(day, group);
    if (!substitute) continue;
    const alternatives = substitutesByDish.get(removed[0]) || new Map();
    alternatives.set(substitute.dishId, substitute);
    substitutesByDish.set(removed[0], alternatives);
    substituteIds.add(substitute.dishId);
  }

  return dishes.filter(dish => !substituteIds.has(dish.id)).map(dish => {
    const substitutes = substitutesByDish.get(dish.id);
    const excludedInGroups = excludedByDish.get(dish.id);
    if (!substitutes && !excludedInGroups) return dish;
    const substituteDishes = substitutes ? [...substitutes.values()] : [];
    return {
      ...dish,
      ...(substituteDishes.length ? { substituteDish: substituteDishes[0], substituteDishes } : {}),
      ...(excludedInGroups ? { excludedInGroups } : {}),
    };
  });
}

function normalizeDishRow(dishRow) {
  return {
    id: dishRow.dishId || dishRow.id,
    dishId: dishRow.dishId || dishRow.id,
    name: dishRow.Dish?.name || dishRow.name || "Món ăn",
    category: dishRow.Dish?.category ?? dishRow.category ?? null,
    categoryLabel: dishRow.Dish?.categoryLabel ?? dishRow.categoryLabel ?? null,
    qty: dishRow.ingredients?.[0]
      ? `${Number(dishRow.ingredients[0].quantityPerPortion)}${dishRow.ingredients[0].unit}`
      : "50g",
    ingredients: Array.isArray(dishRow.ingredients)
      ? dishRow.ingredients.map(
        (ing) => ing.ingredient?.name || ing.name || "Nguyên liệu",
      )
      : [],
  };
}

function normalizeSeasoningName(s) {
  return (
    s.ingredientEntry?.Ingredient?.name ||
    s.ingredientEntry?.ingredient?.name ||
    s.Ingredient?.name ||
    s.ingredient?.name ||
    s.name ||
    "Gia vị"
  );
}

function collectDayMealCodes(day, extraCodes = []) {
  const codes = [];
  if (Array.isArray(day?.meals)) {
    for (const meal of day.meals) {
      if (meal?.mealType) codes.push(meal.mealType);
    }
  }
  for (const row of day?.menuDayDishes || []) {
    if (row?.mealType) codes.push(row.mealType);
  }
  for (const row of day?.mealSeasonings || []) {
    if (row?.mealType) codes.push(row.mealType);
  }
  for (const row of day?.portionGroups || []) {
    if (row?.mealType) codes.push(row.mealType);
  }
  for (const code of extraCodes || []) {
    if (code) codes.push(code);
  }
  return [...new Set(codes)];
}

function findDayMealEntry(day, mealType) {
  if (!Array.isArray(day?.meals)) return null;
  return day.meals.find((meal) => meal?.mealType === mealType) || null;
}

export function adaptWeeklyMenuToCardList(weeklyMenu, schoolMeals = []) {
  if (!weeklyMenu || !weeklyMenu.menuDays) return [];
  if (!hasMenuScope(weeklyMenu)) return [];

  const result = [];
  const menuDays = Array.isArray(weeklyMenu.menuDays)
    ? weeklyMenu.menuDays
    : [];

  menuDays.forEach((day) => {
    const dateStr = formatDateVN(day.menuDate);
    const rawDate =
      typeof day.menuDate === "string"
        ? day.menuDate.slice(0, 10)
        : new Date(day.menuDate).toISOString().slice(0, 10);
    const weekCategory = getWeekRelative(day.menuDate);
    const dayStatus = normalizeStatus(day.approvalStatus || weeklyMenu.status);
    const dayStatusLabel = getStatusLabel(dayStatus);

    const dishesByMeal = {};
    const seasoningsByMeal = {};
    const mealNameByCode = {};

    if (Array.isArray(day.meals)) {
      day.meals.forEach((meal) => {
        if (meal?.mealType && meal.mealName) {
          mealNameByCode[meal.mealType] = meal.mealName;
        }
      });
    }

    const fallbackMealCode = firstActiveMealCode(schoolMeals);

    if (Array.isArray(day.menuDayDishes)) {
      day.menuDayDishes.forEach((dishRow) => {
        const mealType = dishRow.mealType || fallbackMealCode;
        if (!mealType) return;
        if (dishRow.mealName && !mealNameByCode[mealType]) {
          mealNameByCode[mealType] = dishRow.mealName;
        }
        if (!dishesByMeal[mealType]) dishesByMeal[mealType] = [];
        dishesByMeal[mealType].push(normalizeDishRow(dishRow));
      });
    }

    if (Array.isArray(day.mealSeasonings)) {
      day.mealSeasonings.forEach((s) => {
        const mType = s.mealType || fallbackMealCode;
        if (!mType) return;
        if (s.mealName && !mealNameByCode[mType]) {
          mealNameByCode[mType] = s.mealName;
        }
        const sName = normalizeSeasoningName(s);
        if (!seasoningsByMeal[mType]) seasoningsByMeal[mType] = [];
        if (!seasoningsByMeal[mType].includes(sName)) {
          seasoningsByMeal[mType].push(sName);
        }
      });
    }

    const portionGroups = Array.isArray(day.portionGroups)
      ? day.portionGroups
      : [];

    const rawCodes = collectDayMealCodes(day);
    const orderedCodes = orderMealCodes(rawCodes, schoolMeals);
    const mealCodesToCheck = orderedCodes.length
      ? orderedCodes
      : fallbackMealCode
        ? [fallbackMealCode]
        : [];

    const preparedMeals = mealCodesToCheck.map((mealType) => {
      const mealEntry = findDayMealEntry(day, mealType);
      const mealGroups = portionGroups.filter((g) => g.mealType === mealType);
      const finalDishes = groupMenuCardDishes(day, mealType, dishesByMeal[mealType] || []);
      const subDish = finalDishes.find((dish) => dish.substituteDish)?.substituteDish || null;
      const mealSeasonings = seasoningsByMeal[mealType] || [];
      return {
        mealType,
        mealName: mealEntry?.mealName ?? mealNameByCode[mealType] ?? null,
        finalDishes,
        subDish,
        mealGroups,
        mealSeasonings,
      };
    });

    const hasAnyDishes = preparedMeals.some((item) => item.finalDishes.length > 0);
    const cardsToEmit = preparedMeals.filter((item, index) => {
      if (item.finalDishes.length > 0 || item.mealSeasonings.length > 0) return true;
      return !hasAnyDishes && index === 0;
    });

    cardsToEmit.forEach((item, index) => {
      const { mealType, mealName, finalDishes, subDish, mealGroups, mealSeasonings } = item;
      const resolvedLabel = mealLabel(mealType, schoolMeals, mealName);
      const allergyGroup = mealGroups.find((g) => !g.isDefault);
      const cardCodeIndex = String(index + 1).padStart(2, "0");

      result.push({
        id: `${weeklyMenu.id}_${day.id}_${mealType}`,
        weeklyMenuId: weeklyMenu.id,
        menuDayId: day.id,
        code: `TD-${rawDate.replace(/-/g, "")}-${cardCodeIndex}`,
        name: weeklyMenu.title || `Thực đơn ${dateStr} (${resolvedLabel})`,
        date: dateStr,
        rawDate,
        week: weekCategory,
        mealType,
        mealName,
        mealTypeLabel: resolvedLabel,
        targetScope: menuScopeLabel(weeklyMenu),
        gradeIds: (weeklyMenu.grades || []).map((row) => row.gradeId),
        portionCount: null,
        hasAllergyMenu: Boolean(allergyGroup),
        allergyNote: allergyGroup ? allergyGroup.name : "Không có",
        weeklyStatus: normalizeStatus(weeklyMenu.status),
        submittedAt: weeklyMenu.submittedAt ?? null,
        isSchoolWide: weeklyMenu.isSchoolWide === true,
        optionalMealIds: Array.isArray(weeklyMenu.optionalMealIds) ? weeklyMenu.optionalMealIds : [],
        status: dayStatus,
        statusLabel: dayStatusLabel,
        feedback: "",
        dishes: finalDishes,
        substituteDish: subDish,
        notes: day.note ?? "",
        portionGroups: mealGroups.map((group) => ({
          name: group.name,
          isDefault: group.isDefault,
          dishIds: (group.dishes || []).map((row) => row.dishId),
          avoidedIngredientEntryIds: (group.avoidances || []).map((row) => row.ingredientEntryId),
        })),
        seasonings: mealSeasonings,
      });
    });
  });

  return result;
}

/**
 * Biến đổi chi tiết 1 Thực đơn từ Backend thành ViewModel cho trang MenuDetail
 */
export function adaptBackendMenuDetailToView(
  weeklyMenu,
  targetMenuDayId = null,
  targetMealType = "",
  schoolMeals = [],
) {
  if (!weeklyMenu) return null;

  const days = Array.isArray(weeklyMenu.menuDays) ? weeklyMenu.menuDays : [];
  const currentDay =
    (targetMenuDayId ? days.find((d) => d.id === targetMenuDayId) : days[0]) ||
    days[0] ||
    {};

  const activeConfiguredCodes = Array.isArray(schoolMeals)
    ? schoolMeals.filter((meal) => meal && meal.isActive !== false).map((meal) => meal.code).filter(Boolean)
    : [];
  const dayMealCodes = orderMealCodes(
    collectDayMealCodes(currentDay, activeConfiguredCodes),
    schoolMeals,
  );
  const resolvedMealType =
    targetMealType ||
    dayMealCodes[0] ||
    firstActiveMealCode(schoolMeals) ||
    "";

  const dateStr = formatDateVN(currentDay.menuDate || weeklyMenu.weekStartDate);
  const rawDate =
    typeof currentDay.menuDate === "string"
      ? currentDay.menuDate.slice(0, 10)
      : new Date(currentDay.menuDate || weeklyMenu.weekStartDate)
        .toISOString()
        .slice(0, 10);

  const status = normalizeStatus(
    currentDay.approvalStatus || weeklyMenu.status,
  );
  const statusLabel = getStatusLabel(status);

  // Lọc món theo ca ăn
  const dishes = [];
  if (Array.isArray(currentDay.menuDayDishes)) {
    currentDay.menuDayDishes
      .filter((d) => !resolvedMealType || d.mealType === resolvedMealType)
      .forEach((d) => {
        dishes.push({
          id: d.dishId || d.id,
          dishId: d.dishId,
          name: d.Dish?.name || "Món ăn",
          category: d.Dish?.category ?? null,
          categoryLabel: d.Dish?.categoryLabel ?? null,
          qty: d.ingredients?.[0]
            ? `${Number(d.ingredients[0].quantityPerPortion)}${d.ingredients[0].unit}`
            : "50g",
          portionQty: d.ingredients?.[0]
            ? Number(d.ingredients[0].quantityPerPortion)
            : 50,
          unit: d.ingredients?.[0]?.unit || "g",
          ingredients: Array.isArray(d.ingredients)
            ? d.ingredients.map((i) => i.ingredient?.name || "Nguyên liệu")
            : [],
          ingredientIds: Array.isArray(d.ingredients)
            ? d.ingredients.map((i) => i.ingredientId)
            : [],
          ingredientDetails: Array.isArray(d.ingredients)
            ? d.ingredients.map((i) => ({
              id: i.ingredientId,
              name: i.ingredient?.name || "Nguyên liệu",
              category: i.ingredient?.ingredientCategory?.categoryName || i.ingredient?.category || "Nguyên liệu",
              quantityPerPortion: i.quantityPerPortion != null ? Number(i.quantityPerPortion) : null,
              unit: i.unit || i.ingredient?.defaultUnit || "g",
            }))
            : [],
          ingredientStandards: Array.isArray(d.ingredients)
            ? d.ingredients.map((i) => ({
              ingredientId: i.ingredientId,
              quantityPerPortion: String(i.quantityPerPortion),
              unit: i.unit,
            }))
            : [],
        });
      });
  }

  // Gia vị
  const seasonings = [];
  if (Array.isArray(currentDay.mealSeasonings)) {
    currentDay.mealSeasonings
      .filter((s) => !resolvedMealType || s.mealType === resolvedMealType)
      .forEach((s) => {
        const name =
          s.ingredientEntry?.Ingredient?.name ||
          s.ingredientEntry?.ingredient?.name ||
          s.Ingredient?.name ||
          s.ingredient?.name ||
          "Gia vị";
        seasonings.push({
          id: s.ingredientEntryId,
          ingredientEntryId: s.ingredientEntryId,
          catalogId: s.ingredientEntryId,
          name,
          portionQty: Number(s.quantityPerPortion),
          quantityPerPortion: String(s.quantityPerPortion),
          unit: s.unit,
        });
      });
  }

  // Suất riêng / dị ứng
  const portionGroups = Array.isArray(currentDay.portionGroups)
    ? currentDay.portionGroups
    : [];
  const allergyGroup = portionGroups.find((g) => !g.isDefault);
  // Dùng chung logic với danh sách: duyệt mọi nhóm suất riêng của bữa,
  // gắn (các) món thay thế vào ngay dưới món gốc bị thay.
  const finalDishes = groupMenuCardDishes(currentDay, resolvedMealType, dishes);
  // Bữa không có nhóm mặc định (chỉ có nhóm suất riêng): dùng món được gán rõ trong nhóm riêng đó.
  // selectedGroupDish trả null với nhóm chỉ bớt món (kiêng), nên không tự bịa món thay thế.
  const subDish =
    finalDishes.find((dish) => dish.substituteDish)?.substituteDish ||
    selectedGroupDish(
      currentDay,
      portionGroups.find(
        (group) => !group.isDefault && group.mealType === resolvedMealType,
      ),
    ) ||
    null;

  // Định dạng tiêu đề theo quy tắc thực đơn tuần và khối lớp (hiển thị số tuần, không để ngày)
  const targetScope = menuScopeLabel(weeklyMenu);
  const weekNumber = getISOWeekNumber(new Date(currentDay.menuDate || weeklyMenu.weekStartDate));
  let formattedTitle = weeklyMenu.title || "Thực đơn";
  if (weekNumber && /tuần\s+\d{1,2}\/\d{1,2}\s*[-–—]\s*\d{1,2}\/\d{1,2}/i.test(formattedTitle)) {
    formattedTitle = formattedTitle.replace(/tuần\s+\d{1,2}\/\d{1,2}\s*[-–—]\s*\d{1,2}\/\d{1,2}/gi, `Tuần ${weekNumber}`);
  }

  const mealEntry = findDayMealEntry(currentDay, resolvedMealType);
  const resolvedMealName = mealEntry?.mealName ?? null;
  const resolvedMealLabel = mealLabel(resolvedMealType, schoolMeals, resolvedMealName);
  const mealIndex = dayMealCodes.indexOf(resolvedMealType);
  const mealSequence = String((mealIndex >= 0 ? mealIndex : 0) + 1).padStart(2, "0");

  return {
    id: weeklyMenu.id,
    weeklyMenuId: weeklyMenu.id,
    gradeIds: (weeklyMenu.grades || []).map((row) => row.gradeId),
    menuDayId: currentDay.id,
    code: `TD-${rawDate.replace(/-/g, "")}-${mealSequence}`,
    name: formattedTitle,
    rawWeeklyTitle: weeklyMenu.title || "",
    date: dateStr,
    rawDate,
    mealType: resolvedMealType,
    mealName: resolvedMealName,
    notes: currentDay.note ?? "",
    weeklyStatus: normalizeStatus(weeklyMenu.status),
    submittedAt: weeklyMenu.submittedAt ?? null,
    optionalMealIds: Array.isArray(weeklyMenu.optionalMealIds) ? weeklyMenu.optionalMealIds : [],
    hasMeal: finalDishes.length > 0 || seasonings.length > 0,
    mealTypeLabel: resolvedMealLabel,
    targetScope,
    portionCount: null,
    hasAllergyMenu: Boolean(allergyGroup),
    allergyNote: allergyGroup ? allergyGroup.name : "Không có",
    status,
    statusLabel,
    feedback: "",
    dishes: finalDishes,
    substituteDish: subDish,
    seasonings,
    allDays: days.map((d) => ({
      id: d.id,
      date: formatDateVN(d.menuDate),
      rawDate:
        typeof d.menuDate === "string"
          ? d.menuDate.slice(0, 10)
          : new Date(d.menuDate).toISOString().slice(0, 10),
      status: normalizeStatus(d.approvalStatus),
    })),
  };
}

/**
 * Biến đổi Form tạo mới/sửa thực đơn sang Backend validateMenuWrite Payload
 */
export function adaptFormToBackendWrite({
  name,
  date,
  mealType = "",
  notes = null,
  dishes = [],
  seasonings = [],
}) {
  const normalizedMealType = mealType;
  const menuDateISO = parseDateVNToISO(date);
  const menuDateObj = new Date(menuDateISO);

  // Xác định ngày thứ Hai đầu tuần (weekStartDate)
  const dayOfWeek = menuDateObj.getUTCDay() === 0 ? 7 : menuDateObj.getUTCDay();
  const monday = new Date(menuDateObj);
  monday.setUTCDate(menuDateObj.getUTCDate() - dayOfWeek + 1);
  monday.setUTCHours(0, 0, 0, 0);
  const weekStartDateISO = monday.toISOString().slice(0, 10);

  // Chuyển đổi danh sách món ăn
  const mappedDishes = dishes
    .filter((d) => (d.name || "").trim().length > 0)
    .map((d) => {
      const dishObj = {};
      if (d.dishId) {
        dishObj.dishId = d.dishId;
      } else {
        dishObj.name = (d.name || "").trim();
      }

      // Ingredients
      const ingIds =
        d.ingredientIds || (d.ingredientId ? [d.ingredientId] : []);
      const qtyStr = String(d.portionQty ?? "");
      const unitStr = (d.unit || "g").trim().toLowerCase();

      dishObj.ingredients = Array.isArray(d.ingredientStandards)
        ? d.ingredientStandards.map((standard) => ({
          ingredientId: standard.ingredientId,
          quantityPerPortion: String(standard.quantityPerPortion),
          unit: standard.unit,
        }))
        : ingIds.map((id) => ({
          ingredientId: id,
          quantityPerPortion: qtyStr,
          unit: unitStr,
        }));

      return dishObj;
    });

  // Gia vị
  const isEntryId = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value || "");
  const mappedSeasonings = seasonings
    .filter((s) => s && (s.ingredientEntryId || s.catalogId || s.name?.trim() || isEntryId(s.id)))
    .map((s) => {
      const ingredientEntryId = s.ingredientEntryId || s.catalogId || s.id;
      if (!isEntryId(ingredientEntryId)) {
        throw new Error(`Vui lòng chọn lại gia vị “${s.name || "chưa chọn"}” từ kho trường.`);
      }
      return {
        ingredientEntryId,
        quantityPerPortion: String(s.portionQty ?? s.quantityPerPortion ?? ""),
        unit: (s.unit || "g").trim().toLowerCase(),
      };
    });
  if (new Set(mappedSeasonings.map((s) => s.ingredientEntryId)).size !== mappedSeasonings.length) {
    throw new Error("Mỗi gia vị chỉ được khai báo một lần trong bữa ăn.");
  }

  return {
    weekStartDate: weekStartDateISO,
    title: name.trim(),
    days: [
      {
        menuDate: menuDateISO,
        note: notes ? notes.trim() : null,
        meals: [
          {
            mealType: normalizedMealType,
            dishes: mappedDishes,
            seasonings: mappedSeasonings,
          },
        ],
      },
    ],
  };
}

// The backend PUT contract replaces all days, so merge a meal into a fresh snapshot.
export function menuWeekMeals(snapshot, schoolMeals = []) {
  const configuredCodes = Array.isArray(schoolMeals) && schoolMeals.length
    ? schoolMeals.filter((meal) => meal && meal.isActive !== false).map((meal) => meal.code).filter(Boolean)
    : [];

  return (snapshot.menuDays || []).map(day => {
    const meals = {};
    const seasoningsByMeal = {};
    const mealNames = {};
    const portionGroups = Array.isArray(day.portionGroups) ? day.portionGroups : [];
    const substitutesByMeal = {};
    const dayCodes = orderMealCodes(
      collectDayMealCodes(day, configuredCodes),
      schoolMeals,
    );

    for (const mealType of dayCodes) {
      const mealEntry = findDayMealEntry(day, mealType);
      if (mealEntry?.mealName) mealNames[mealType] = mealEntry.mealName;

      const sourceDishes = (day.menuDayDishes || []).filter(row => row.mealType === mealType);

      const allDishes = sourceDishes.map(row => ({
        id: row.dishId || row.id,
        dishId: row.dishId || row.id,
        name: row.Dish?.name || row.name || "",
        category: row.Dish?.category ?? row.category ?? null,
        categoryLabel: row.Dish?.categoryLabel ?? row.categoryLabel ?? null,
        ingredientIds: (row.ingredients || []).map(line => line.ingredientId),
        ingredientStandards: (row.ingredients || []).map(line => ({ ingredientId: line.ingredientId, quantityPerPortion: String(line.quantityPerPortion), unit: line.unit })),
        ingredientDetails: (row.ingredients || []).map(line => ({
          id: line.ingredientId,
          name: line.ingredient?.name || "",
          category: line.ingredient?.ingredientCategory?.categoryName || line.ingredient?.category || "",
        })),
        ingredients: (row.ingredients || []).map(line => ({
          name: line.ingredient?.name || "",
          category: line.ingredient?.ingredientCategory?.categoryName || line.ingredient?.category || "",
          quantityPerPortion: String(line.quantityPerPortion),
          unit: line.unit,
        })),
        portionQty: row.ingredients?.[0]?.quantityPerPortion ?? "",
        unit: row.ingredients?.[0]?.unit ?? "",
      }));

      substitutesByMeal[mealType] = {};
      const finalDishes = groupMenuCardDishes(day, mealType, allDishes);
      for (const dish of finalDishes) {
        if (dish.substituteDish) substitutesByMeal[mealType][dish.dishId] = dish.substituteDish;
      }
      const subDish = finalDishes.find(dish => dish.substituteDish)?.substituteDish || null;

      meals[mealType] = { dishes: finalDishes, allDishes, substituteDish: subDish };

      const sourceSeasonings = (day.mealSeasonings || []).filter(row => row.mealType === mealType);

      seasoningsByMeal[mealType] = sourceSeasonings.map(row => ({
        id: row.ingredientEntryId, ingredientEntryId: row.ingredientEntryId,
        catalogId: row.ingredientEntryId, ingredientId: row.ingredientEntry?.ingredientId, name: row.ingredientEntry?.Ingredient?.name || row.name || "",
        portionQty: String(row.quantityPerPortion), quantityPerPortion: String(row.quantityPerPortion), unit: row.unit,
      }));
    }
    const portionGroupsByMeal = {};
    for (const mealType of dayCodes) {
      const groups = portionGroups.filter(g => g.mealType === mealType);
      if (groups.length) portionGroupsByMeal[mealType] = groups.map(g => ({ id: g.id, name: g.name, isDefault: g.isDefault, dishIds: (g.dishes || []).map(d => d.dishId), avoidedIngredientEntryIds: (g.avoidances || []).map(a => a.ingredientEntryId) }));
    }
    let firstSub = null;
    for (const mealType of dayCodes) {
      const candidate = Object.values(substitutesByMeal[mealType] || {})[0];
      if (candidate) {
        firstSub = candidate;
        break;
      }
    }
    return {
      date: day.menuDate.slice(0, 10),
      menuDayId: day.id,
      persistedMeals: snapshotDayWrite(day).meals,
      note: day.note ?? null,
      approvalStatus: day.approvalStatus,
      weeklyStatus: snapshot.status,
      canEdit: snapshot.status !== "APPROVED" && day.canEdit !== false &&
        ["DRAFT", "REVISION_REQUIRED"].includes(day.approvalStatus) &&
        snapshot.status !== "PENDING_APPROVAL",
      mealOrder: dayCodes,
      mealNames,
      meals,
      seasoningsByMeal,
      portionGroupsByMeal,
      substitutesByMeal,
      substituteDish: firstSub,
      seasonings: seasoningsByMeal[dayCodes[0]] || [],
    };
  });
}

export function mergeMenuMealWrite(snapshot, edited, selectedId) {
  if (!snapshot?.id || !Array.isArray(snapshot.menuDays)) {
    throw new Error("Không tải được đầy đủ thực đơn tuần; chưa lưu thay đổi.");
  }
  if (snapshot.status === "PENDING_APPROVAL") {
    throw new Error("Thực đơn đang chờ BGH duyệt, chưa sửa được.");
  }
  if (!["DRAFT", "REVISION_REQUIRED"].includes(snapshot.status)) {
    throw new Error("Thực đơn đã duyệt, không thể sửa.");
  }
  const incomingDay = edited.days[0];
  const selectedDayId = selectedId?.split("_")[1];
  const originalDay = snapshot.menuDays.find(day => day.id === selectedDayId);
  if (originalDay?.approvalStatus === "APPROVED" || originalDay?.canEdit === false) {
    throw new Error("Ngày thực đơn đã duyệt, không thể sửa.");
  }
  if (selectedDayId && (!originalDay || originalDay.menuDate.slice(0, 10) !== incomingDay.menuDate)) {
    throw new Error("Vui lòng mở đúng ngày thực đơn cần sửa từ danh sách.");
  }
  const weekStartDate = snapshot.weekStartDate.slice(0, 10);
  if (weekStartDate !== edited.weekStartDate) {
    throw new Error("Không thể chuyển bữa ăn sang tuần khác bằng thao tác sửa.");
  }
  const days = snapshot.menuDays.map(snapshotDayWrite);
  const target = days.find(day => day.menuDate === incomingDay.menuDate);
  if (!target) throw new Error("Không tìm thấy ngày thực đơn cần sửa.");
  target.note = incomingDay.note;
  target.meals = [
    ...target.meals.filter(meal => !incomingDay.meals.some(editedMeal => editedMeal.mealType === meal.mealType)),
    ...incomingDay.meals,
  ];
  return { weekStartDate, title: edited.title, days };
}

const NON_MEAL_ARRAY_KEYS = new Set(["seasonings", "persistedMeals", "allDays", "days", "mealOrder"]);

function dayMealCodesForWrite(day, mealCodes = null) {
  if (Array.isArray(mealCodes) && mealCodes.length) return mealCodes;
  const codes = new Set(Array.isArray(day?.mealOrder) ? day.mealOrder : []);
  for (const key of Object.keys(day?.substitutesByMeal || {})) codes.add(key);
  for (const key of Object.keys(day?.seasoningsByMeal || {})) codes.add(key);
  for (const key of Object.keys(day?.portionGroupsByMeal || {})) codes.add(key);
  for (const [key, value] of Object.entries(day || {})) {
    if (!NON_MEAL_ARRAY_KEYS.has(key) && Array.isArray(value) && key === key.toUpperCase()) {
      codes.add(key);
    }
  }
  if (!codes.size) return [];
  return [...codes];
}

export function menuDayWrite(day, mealCodes = null) {
  if (!day.useDishRecipes && day.persistedMeals) return { menuDate: day.dateISO || day.date, note: day.note ?? null, meals: day.persistedMeals };
  const targetCodes = dayMealCodesForWrite(day, mealCodes);
  const firstMealCode = targetCodes[0];
  const meals = targetCodes.flatMap(mealType => {
    const dishes = [
      ...(day[mealType] || []),
      ...Object.values(day.substitutesByMeal?.[mealType] || {}),
    ].filter(Boolean);
    if (!dishes.length) return [];
    const rows = day.seasoningsByMeal?.[mealType] || (mealType === firstMealCode ? day.seasonings || [] : []);
    return [{
      mealType,
      dishes: [...new Map(dishes.map(dish => [dish.dishId || dish.id, dish])).values()].map(dish => ({
        dishId: dish.dishId || dish.id,
        ...(day.useDishRecipes ? {} : {
          ingredients: (dish.ingredientStandards || []).map(line => ({
            ingredientId: line.ingredientId, quantityPerPortion: String(line.quantityPerPortion), unit: line.unit,
          }))
        }),
      })),
      ...(day.useDishRecipes ? { useDishRecipes: true } : {}),
      ...(day.portionGroupsByMeal?.[mealType] ? { portionGroups: day.portionGroupsByMeal[mealType] } : {}),
      seasonings: day.useDishRecipes ? [] : rows.map(line => ({
        ingredientEntryId: line.ingredientEntryId || line.id,
        quantityPerPortion: String(line.quantityPerPortion ?? line.portionQty), unit: line.unit,
      })),
    }];
  });
  return { menuDate: day.dateISO || day.date, note: day.note ?? null, meals };
}

export function mergeMenuDayWrite(snapshot, day) {
  const original = snapshot?.menuDays?.find(row => row.menuDate.slice(0, 10) === day.dateISO);
  if (!original) throw new Error("Không tìm thấy ngày thực đơn cần sửa. Vui lòng tải lại.");
  if (original.approvalStatus === "APPROVED" || original.canEdit === false) {
    throw new Error("Ngày thực đơn đã duyệt, không thể sửa.");
  }
  const payload = mergeMenuMealWrite(snapshot, {
    weekStartDate: snapshot.weekStartDate.slice(0, 10), title: snapshot.title,
    days: [menuDayWrite({ ...day, note: day.note ?? original.note })],
  }, `${snapshot.id}_${original.id}`);
  // A day editor replaces both meals, including an explicitly removed meal.
  payload.days.find(row => row.menuDate === day.dateISO).meals = menuDayWrite(day).meals;
  return payload;
}

function snapshotDayWrite(day) {
  return ({
    menuDate: day.menuDate.slice(0, 10),
    note: day.note ?? null,
    meals: [...new Set(day.menuDayDishes.map(dish => dish.mealType))].map(mealType => ({
      mealType,
      ...((day.portionGroups || []).some(group => group.mealType === mealType) ? {
        portionGroups: day.portionGroups.filter(group => group.mealType === mealType).map(group => ({
          id: group.id, name: group.name, isDefault: group.isDefault,
          dishIds: (group.dishes || []).map(dish => dish.dishId),
          avoidedIngredientEntryIds: (group.avoidances || []).map(line => line.ingredientEntryId),
        })),
      } : {}),
      dishes: day.menuDayDishes.filter(dish => dish.mealType === mealType).map(dish => ({
        dishId: dish.dishId,
        ingredients: (dish.ingredients || []).map(line => ({
          ingredientId: line.ingredientId,
          quantityPerPortion: String(line.quantityPerPortion),
          unit: line.unit,
        })),
      })),
      seasonings: (day.mealSeasonings || []).filter(line => line.mealType === mealType).map(line => ({
        ingredientEntryId: line.ingredientEntryId,
        quantityPerPortion: String(line.quantityPerPortion),
        unit: line.unit,
      })),
    })),
  });
}
