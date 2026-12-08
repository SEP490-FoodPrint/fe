import http from "../01_axios";
import STORAGE, { getStorage } from "src/lib/storage";
import { dishIngredientIds, dishForGrades, previewMealRecipe } from "../DishService";
import {
  apiMenus,
  apiMenuDetail,
  apiSubmitMenu,
  apiReviewMenu,
  apiMenuReviews,
  apiAllergyCheck,
  apiIngredientOptions,
  apiPortionGroups,
  apiGetMenuApprovalWeek,
} from "./urls";
import {
  adaptWeeklyMenuToCardList,
  adaptBackendMenuDetailToView,
  adaptFormToBackendWrite,
  mergeMenuMealWrite,
  mergeMenuDayWrite,
  menuWeekMeals,
  SCHOOL_DAY_LABELS,
  parseDateVNToISO,
} from "./adapter";

const weekScheduleCache = new Map();
const weekScheduleRequests = new Map();
const WEEK_SCHEDULE_CACHE_MS = 15000;

// Allergy inspection must still run when a legacy recipe cannot be aggregated.
export async function inspectMenuMealSelection({ dishes, seasonings = [], refreshRecipe = false, gradeIds = [], gradeSnapshots = {} }) {
  if (gradeIds.length > 1) {
    const gradePreviews = await Promise.all(gradeIds.map(async gradeId => {
      const snapshot = !refreshRecipe ? gradeSnapshots[gradeId] : null;
      const selected = snapshot?.dishes || dishes.map(dish => dish.gradeRecipes ? dishForGrades(dish, [gradeId]) : dish);
      const result = await inspectMenuMealSelection({ dishes: selected, seasonings: snapshot?.seasonings || seasonings, refreshRecipe: refreshRecipe || !snapshot, gradeIds: [gradeId] });
      return { ...result, gradeId, recipe: result.recipe || { dishes: selected.map(dish => ({ dishId: dish.dishId || dish.id, ingredients: dish.ingredientStandards || [] })), seasonings: result.seasonings } };
    }));
    const conflicts = new Map();
    for (const preview of gradePreviews) for (const conflict of preview.allergies?.conflicts || []) {
      const key = conflict.ingredientEntryId || conflict.ingredientId;
      const previous = conflicts.get(key);
      const classes = [...new Map([...(previous?.affectedClasses || []), ...(conflict.affectedClasses || [])].map(row => [row.classId || row.className, row])).values()];
      conflicts.set(key, { ...conflict, affectedClasses: classes, affectedStudentsCount: classes.reduce((total, row) => total + row.count, 0) });
    }
    return {
      allergies: gradePreviews.every(row => row.allergies) ? { hasConflict: conflicts.size > 0, conflicts: [...conflicts.values()] } : null,
      seasonings: gradePreviews[0]?.seasonings || [],
      issues: gradePreviews.flatMap(row => row.issues.map(issue => `Khối ${gradeIds.indexOf(row.gradeId) + 1}: ${issue}`)),
      gradePreviews,
    };
  }
  const selected = [...new Map(dishes.map(dish => [dish.dishId || dish.id, dish])).values()];
  if (!selected.length) {
    return { allergies: { hasConflict: false, conflicts: [] }, seasonings: [], issues: [] };
  }
  let ingredientIds = [...new Set([
    ...selected.flatMap(dishIngredientIds),
    ...(!refreshRecipe ? seasonings.map(line => line.ingredientId) : []),
  ].filter(Boolean))];
  const [preview, check] = await Promise.allSettled([
    refreshRecipe ? previewMealRecipe(selected.map(dish => dish.dishId || dish.id), gradeIds) : Promise.resolve(null),
    ingredientIds.length ? MenuService.checkAllergies(ingredientIds, gradeIds) : Promise.resolve(null),
  ]);
  const issues = [];
  let allergies = check.status === "fulfilled" ? check.value?.data ?? null : null;
  const recipe = preview.status === "fulfilled" ? preview.value : null;
  if (preview.status === "rejected") {
    issues.push(`Chưa tổng hợp được định lượng: ${preview.reason?.message || "Vui lòng kiểm tra công thức món."}`);
  }
  if (Array.isArray(recipe?.ingredientIds) && recipe.ingredientIds.length) {
    const combined = [...new Set(gradeIds.length ? recipe.ingredientIds : [...ingredientIds, ...recipe.ingredientIds])];
    // A database preview may contain identities missing from an older catalog response.
    if (JSON.stringify([...combined].sort()) !== JSON.stringify([...ingredientIds].sort())) {
      ingredientIds = combined;
      try {
        allergies = (await MenuService.checkAllergies(ingredientIds, gradeIds)).data;
      } catch (error) {
        allergies = null;
        issues.push(`Chưa kiểm tra được dị ứng: ${error.message || "Vui lòng thử lại."}`);
      }
    } else if (check.status === "rejected") {
      issues.push(`Chưa kiểm tra được dị ứng: ${check.reason?.message || "Vui lòng thử lại."}`);
    }
    seasonings = (recipe.seasonings || []).map(line => ({ ...line, id: line.ingredientEntryId, portionQty: line.quantityPerPortion }));
  } else {
    if (check.status === "rejected") {
      issues.push(`Chưa kiểm tra được dị ứng: ${check.reason?.message || "Vui lòng thử lại."}`);
    }
    const missing = selected.filter(dish => !dishIngredientIds(dish).length);
    if (missing.length) {
      issues.push(`Chưa đủ dữ liệu nguyên liệu để kiểm tra dị ứng: ${missing.map(dish => dish.name || "Món chưa có công thức").join(", ")}.`);
    }
  }
  return { allergies, seasonings, issues, recipe };
}

let weekScheduleGeneration = 0;
export const invalidateWeekScheduleCache = () => {
  weekScheduleGeneration += 1;
  weekScheduleCache.clear();
  weekScheduleRequests.clear();
};

const menuListCache = new Map();
const menuListRequests = new Map();
const MENU_LIST_CACHE_MS = 30000;
let menuListGeneration = 0;
export const invalidateMenuListCache = () => {
  menuListGeneration += 1;
  menuListCache.clear();
  menuListRequests.clear();
};

let academicCalendarCache = null;
let academicCalendarCacheTime = 0;
const ACADEMIC_CALENDAR_CACHE_MS = 600000; // 10 phút cache bộ nhớ

let menuContextCache = null;
let menuContextCacheTime = 0;
const MENU_CONTEXT_CACHE_MS = 300000; // 5 phút cache cấu hình trường

/**
 * MenuService: Kết nối Frontend với Backend API (/api/v1/menus)
 * Gọi 100% API thực từ Backend, không dùng Mock Data fallback.
 */
// Lưu/gửi thực đơn cả tuần chạy hàng trăm truy vấn; chờ lâu hơn mức chung 30 giây (BE giữ transaction tới 60 giây).
const SLOW_MENU_WRITE_MS = 120000;

/** Lỗi do không nhận được phản hồi (hết giờ chờ, mất mạng), không phải lỗi máy chủ trả về. */
export const isNoResponseError = (err) => Boolean(err?.isAxiosError && !err.response);

export const SLOW_RESPONSE_TEXT =
  "Máy chủ phản hồi chậm nên chưa nhận được kết quả. Tải lại danh sách thực đơn để xem trạng thái trước khi thử lại.";

const MenuService = {
  saveGradeBatch: async (payload, { submit = false } = {}) => {
    const response = await http.post(`${apiMenus}/grade-batch`, { ...payload, submit }, { notifyOnError: false, timeout: SLOW_MENU_WRITE_MS });
    if (!Array.isArray(response?.data?.menus) || !response.data.menus.length || !Array.isArray(response.data.allergyChecks)) throw new Error("Phản hồi thiếu thực đơn hoặc đối soát theo khối. Vui lòng tải lại trước khi lưu tiếp.");
    MenuService.invalidateMenuCache();
    return response;
  },
  submitMenuGroup: async menuIds => {
    const response = await http.post(`${apiMenus}/submit-group`, { menuIds: [...new Set(menuIds)] }, { notifyOnError: false, timeout: SLOW_MENU_WRITE_MS });
    if (!Array.isArray(response?.data?.menus)) throw new Error("Chưa nhận được trạng thái gửi duyệt của các khối.");
    MenuService.invalidateMenuCache();
    return response;
  },
  /**
   * Sau khi hết giờ chờ lưu/gửi thực đơn tuần: đọc lại trạng thái (không qua cache) để biết máy chủ đã xử lý xong chưa.
   * Đúng khi mọi khối đã chọn có thực đơn tuần cập nhật (lưu nháp) hoặc đã gửi duyệt (gửi duyệt) từ lúc bấm.
   */
  confirmWeekMenuWrite: async ({ weekStartDate, gradeIds = [] }, startedAt, { submitted = false } = {}) => {
    MenuService.invalidateMenuCache();
    const response = await http.get(apiMenus, { params: { weekStartDate, limit: 50 }, notifyOnError: false });
    const items = Array.isArray(response?.data?.items) ? response.data.items : [];
    const since = startedAt - 2 * 60 * 1000; // chừa lệch giờ giữa máy và máy chủ
    const landed = (menu) => submitted
      ? ["PENDING_APPROVAL", "APPROVED"].includes(menu.status) && Date.parse(menu.submittedAt) >= since
      : Date.parse(menu.updatedAt) >= since;
    return gradeIds.length > 0 && gradeIds.every((gradeId) =>
      items.some((menu) => (menu.isSchoolWide || menu.gradeIds?.includes(gradeId)) && landed(menu)),
    );
  },
  getContext: async ({ forceRefresh = false } = {}) => {
    if (!forceRefresh && menuContextCache && (Date.now() - menuContextCacheTime < MENU_CONTEXT_CACHE_MS)) {
      return menuContextCache;
    }
    const response = await http.get(`${apiMenus}/context`, { notifyOnError: false });
    if (!response?.data?.id) throw new Error("Không tải được cấu hình trường.");
    menuContextCache = response.data;
    menuContextCacheTime = Date.now();
    return response.data;
  },
  getMealRequirements: async (menuDayId, mealType) => {
    const response = await http.get(`${apiMenus}/days/${menuDayId}/meals/${mealType}/requirements`, { notifyOnError: false });
    if (!response?.data) throw new Error("Không tải được nhu cầu suất ăn đã chốt.");
    return response.data;
  },
  invalidateMenuCache: () => {
    academicCalendarCache = null;
    menuContextCache = null;
    invalidateWeekScheduleCache();
    invalidateMenuListCache();
  },

  getAcademicCalendar: async ({ forceRefresh = false } = {}) => {
    if (!forceRefresh && academicCalendarCache && (Date.now() - academicCalendarCacheTime < ACADEMIC_CALENDAR_CACHE_MS)) {
      return academicCalendarCache;
    }
    const response = await http.get(`${apiMenus}/academic-calendar`, {
      notifyOnError: false,
    });
    if (!Array.isArray(response?.data?.academicYears)) {
      throw new Error("Không tải được cấu hình năm học từ hệ thống.");
    }
    academicCalendarCache = response.data;
    academicCalendarCacheTime = Date.now();
    return response.data;
  },

  /**
   * Lấy danh sách thực đơn tuần từ Backend API
   */
  getMenus: async (params = {}) => {
    const identity = getStorage(STORAGE.USER_INFO);
    const status = params.status === "REVISION_REQUESTED" ? "REVISION_REQUIRED" : params.status;
    const cacheKey = JSON.stringify({
      userId: identity?.id || identity?._id || "",
      schoolId: identity?.schoolId || identity?.orgId || "",
      status:
        status && status !== "all"
          ? status
          : "all",
      weekStartDate: params.weekStartDate || "all",
      date: params.date || "",
      search: params.search?.trim() || "",
      page: params.page || 1,
      limit: params.limit || 50,
      allPages: Boolean(params.allPages),
      includeAllergyDishes: Boolean(params.includeAllergyDishes),
      gen: menuListGeneration,
    });

    const cached = menuListCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < MENU_LIST_CACHE_MS) {
      return cached.data;
    }

    if (menuListRequests.has(cacheKey)) {
      return menuListRequests.get(cacheKey);
    }

    const requestPromise = (async () => {
      try {
        const response = await http.get(apiMenus, {
          params: {
            limit: params.limit || 50,
            page: params.page || 1,
            status:
              status && status !== "all"
                ? status
                : undefined,
            weekStartDate: params.weekStartDate || undefined,
            date: params.date || undefined,
            search: params.search?.trim() || undefined,
          },
          notifyOnError: false,
        });

        const rawItems =
          response?.data?.items || response?.items || response?.data || [];

        if (params.allPages && Array.isArray(rawItems)) {
          const limit = params.limit || 50;
          const total = response?.data?.pagination?.totalItems || rawItems.length;
          for (let page = (params.page || 1) + 1; rawItems.length < total; page++) {
            const next = await http.get(apiMenus, { params: { limit, page, status: status && status !== "all" ? status : undefined, weekStartDate: params.weekStartDate || undefined, date: params.date || undefined, search: params.search?.trim() || undefined }, notifyOnError: false });
            if (!Array.isArray(next?.data?.items)) throw new Error("Không tải được danh sách thực đơn.");
            if (!next.data.items.length) break;
            rawItems.push(...next.data.items);
          }
        }

        const weeklyMenus = params.includeAllergyDishes && Array.isArray(rawItems)
          ? await Promise.all(rawItems.map(async (menu) => {
            // The list identifies separate portions; dish membership is in the detail.
            const needsDetail = menu.menuDays?.some(day =>
              day.portionGroups?.some(group => !group.isDefault) &&
              day.portionGroups.some(group => !Array.isArray(group.dishes)),
            );
            if (!needsDetail) return menu;

            const response = await http.get(apiMenuDetail(menu.id), { notifyOnError: false });
            const detail = response?.data || response;
            if (detail?.id !== menu.id || !Array.isArray(detail.menuDays)) {
              throw new Error("Không tải được món thay thế dị ứng của thực đơn tuần.");
            }
            const daysById = new Map(detail.menuDays.map(day => [day.id, day]));
            return {
              ...menu,
              menuDays: menu.menuDays.map(day => ({
                ...day,
                portionGroups: daysById.get(day.id)?.portionGroups ?? day.portionGroups,
              })),
            };
          }))
          : rawItems;

        const cardList = Array.isArray(weeklyMenus)
          ? weeklyMenus.flatMap((menu) => adaptWeeklyMenuToCardList(menu, params.schoolMeals))
          : [];

        const result = {
          isOk: true,
          success: true,
          data: cardList,
          total: cardList.length,
          isMock: false,
        };
        menuListCache.set(cacheKey, { timestamp: Date.now(), data: result });
        return result;
      } finally {
        menuListRequests.delete(cacheKey);
      }
    })();

    menuListRequests.set(cacheKey, requestPromise);
    return requestPromise;
  },

  getRawWeeklyMenu: async (weeklyId) => {
    const response = await http.get(apiMenuDetail(weeklyId), {
      notifyOnError: false,
    });
    return response?.data || response;
  },

  /**
   * Lấy chi tiết 1 thực đơn theo ID (WeeklyMenuId hoặc compound id)
   */
  getMenuDetail: async (id, schoolMeals = []) => {
    if (!id) throw new Error("Thiếu mã định danh thực đơn.");

    let weeklyId = id;
    let targetDayId = null;
    let targetMealType = "";

    if (typeof id === "string" && id.includes("_")) {
      const parts = id.split("_");
      weeklyId = parts[0];
      targetDayId = parts[1];
      targetMealType = parts[2] || "";
    }

    const rawMenu = await MenuService.getRawWeeklyMenu(weeklyId);

    if (rawMenu && rawMenu.id) {
      const viewData = adaptBackendMenuDetailToView(
        rawMenu,
        targetDayId,
        targetMealType,
        schoolMeals,
      );
      return {
        isOk: true,
        success: true,
        data: viewData,
        isMock: false,
      };
    }

    throw new Error("Không tìm thấy dữ liệu chi tiết thực đơn.");
  },

  /**
   * Lấy lịch thực đơn học đường theo tuần (Thứ 2 đến Thứ 6)
   */
  getWeekSchedule: async (date, selection = {}) => {
    const isoDate =
      typeof date === "string" && date.includes("/")
        ? parseDateVNToISO(date)
        : date || new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const targetDate = new Date(`${isoDate}T00:00:00Z`);
    const targetDay = targetDate.getUTCDay();
    const monday = new Date(targetDate);
    monday.setUTCDate(monday.getUTCDate() - ((targetDay + 6) % 7));
    const user = getStorage(STORAGE.USER_INFO);
    const schoolId = user?.schoolId || user?.orgId || user?.school_id || "";
    const userId = user?.id || user?._id || "school_user";
    const weekStartDate = monday.toISOString().slice(0, 10);
    const weekKey = `${userId}:${schoolId}:${weekStartDate}:${selection.menuId || ""}:${[...(selection.gradeIds || [])].sort().join(",")}`;
    const personalize = (result) => ({
      ...result,
      data: {
        ...result.data,
        targetDate: isoDate,
        targetDayOfWeek: targetDay || 7,
        targetDayLabel: SCHOOL_DAY_LABELS[targetDay],
        isTargetSchoolDay: targetDay >= 1 && targetDay <= 5,
      },
    });

    const cached = weekKey && weekScheduleCache.get(weekKey);
    if (cached && cached.expiresAt > Date.now()) return personalize(cached.result);
    if (weekKey && weekScheduleRequests.has(weekKey)) return personalize(await weekScheduleRequests.get(weekKey));

    const generation = weekScheduleGeneration;
    const request = (async () => {
      const response = await http.get(`${apiMenus}/week-schedule`, {
        params: { date: isoDate, ...(selection.menuId ? { menuId: selection.menuId } : {}), ...(selection.gradeIds?.length ? { gradeIds: [...selection.gradeIds].sort().join(",") } : {}) },
        notifyOnError: false,
      });
      if (response?.data) {
        const schedule = response.data;
        let mealDays = [];
        if (schedule.weeklyMenuId) {
          const detail = await http.get(apiMenuDetail(schedule.weeklyMenuId), { notifyOnError: false });
          if (!detail?.data?.id) throw new Error("Không tải được nội dung thực đơn tuần.");
          mealDays = menuWeekMeals(detail.data, selection.schoolMeals);
        }
        return { isOk: true, success: true, data: { ...schedule, days: (schedule.days || []).map(day => ({ ...day, ...mealDays.find(mealDay => mealDay.date === day.date) })) }, isMock: false };
      }
      throw new Error("Không tải được lịch thực đơn tuần từ hệ thống.");
    })();

    if (weekKey) weekScheduleRequests.set(weekKey, request);
    try {
      const result = await request;
      if (weekKey && generation === weekScheduleGeneration) {
        weekScheduleCache.set(weekKey, { result, expiresAt: Date.now() + WEEK_SCHEDULE_CACHE_MS });
      }
      return personalize(result);
    } finally {
      if (weekKey && weekScheduleRequests.get(weekKey) === request) weekScheduleRequests.delete(weekKey);
    }
  },

  /**
   * Tạo thực đơn mới (Lưu nháp hoặc tạo để gửi duyệt)
   */
  createMenu: async ({ formState, dishes, substituteDish, seasonings }) => {
    const payload = adaptFormToBackendWrite({
      name: formState.name,
      date: formState.date,
      mealType: formState.mealType || "",
      notes: formState.notes,
      dishes,
      seasonings,
    });

    const response = await http.post(apiMenus, payload, { notifyOnError: false });
    const createdMenu = response?.data || response;
    invalidateWeekScheduleCache();
    invalidateMenuListCache();

    // Nếu có món thay thế cho học sinh dị ứng, cập nhật Portion Group
    if (
      createdMenu?.id &&
      createdMenu?.menuDays?.[0]?.id &&
      substituteDish?.name?.trim()
    ) {
      try {
        const menuDayId = createdMenu.menuDays[0].id;
        const mealType = formState.mealType || "";
        await MenuService.savePortionGroups(menuDayId, mealType, [
          {
            name: "Suất ăn thường tiêu chuẩn",
            isDefault: true,
            dishIds: dishes.filter((d) => d.dishId).map((d) => d.dishId),
            avoidedIngredientEntryIds: [],
          },
        ]);
      } catch (groupErr) {
        console.warn("Lưu nhóm suất ăn bổ sung:", groupErr.message);
      }
    }

    return {
      isOk: true,
      success: true,
      data: createdMenu,
      message: "Đã tạo thực đơn nháp trên hệ thống thành công",
      isMock: false,
    };
  },

  /**
   * Cập nhật thực đơn
   */
  saveMenuDay: async (id, day, { submit = false } = {}) => {
    const weeklyId = id.split("_")[0];
    const snapshotResponse = await http.get(apiMenuDetail(weeklyId), { notifyOnError: false });
    const payload = mergeMenuDayWrite(snapshotResponse?.data, day);
    const response = submit
      ? await http.post(`${apiMenuDetail(weeklyId)}/revise-and-submit`, payload, { notifyOnError: false })
      : await http.put(apiMenuDetail(weeklyId), payload, { notifyOnError: false });
    invalidateWeekScheduleCache();
    invalidateMenuListCache();
    return response;
  },

  updateMenu: async (id, { formState, dishes, substituteDish, seasonings }) => {
    let weeklyId = id;
    if (typeof id === "string" && id.includes("_")) {
      weeklyId = id.split("_")[0];
    }

    const edited = adaptFormToBackendWrite({
      name: formState.name,
      date: formState.date,
      mealType: formState.mealType || "",
      notes: formState.notes,
      dishes,
      seasonings,
    });

    // PUT replaces the week. Re-read and preserve every untouched day/meal.
    const snapshotResponse = await http.get(apiMenuDetail(weeklyId), { notifyOnError: false });
    const snapshot = snapshotResponse?.data;
    const payload = mergeMenuMealWrite(snapshot, edited, id);
    const response = await http.put(apiMenuDetail(weeklyId), payload, { notifyOnError: false });
    invalidateWeekScheduleCache();
    invalidateMenuListCache();
    return {
      isOk: true,
      success: true,
      data: response?.data || response,
      message: "Đã cập nhật thực đơn thành công",
      isMock: false,
    };
  },

  /**
   * Gửi thực đơn lên Ban Giám Hiệu phê duyệt
   */
  submitMenu: async (id) => {
    let weeklyId = id;
    if (typeof id === "string" && id.includes("_")) {
      weeklyId = id.split("_")[0];
    }

    const response = await http.post(apiSubmitMenu(weeklyId), {}, { notifyOnError: false });
    invalidateWeekScheduleCache();
    invalidateMenuListCache();
    return {
      isOk: true,
      success: true,
      data: response?.data || response,
      message: "Đã gửi thực đơn chờ Ban Giám Hiệu phê duyệt",
      isMock: false,
    };
  },

  /**
   * Xóa thực đơn bản nháp
   */
  deleteMenu: async (id) => {
    let weeklyId = id;
    if (typeof id === "string" && id.includes("_")) {
      weeklyId = id.split("_")[0];
    }

    const response = await http.delete(apiMenuDetail(weeklyId));
    invalidateWeekScheduleCache();
    invalidateMenuListCache();
    return {
      isOk: true,
      success: true,
      data: response?.data || response,
      message: "Đã xóa thực đơn nháp thành công",
      isMock: false,
    };
  },

  /**
   * Kiểm tra dị ứng học đường theo danh sách nguyên liệu đã chọn
   */
  checkAllergies: async (ingredientIds, gradeIds = []) => {
    if (!ingredientIds || ingredientIds.length === 0) {
      return { isOk: true, data: { hasConflict: false, conflicts: [] } };
    }

    const response = await http.post(
      apiAllergyCheck,
      { ingredientIds, ...(gradeIds.length ? { gradeIds } : {}) },
      { notifyOnError: false },
    );
    const data = response?.data || response;
    if (!Array.isArray(data?.conflicts)) throw new Error("Kết quả đối soát dị ứng không hợp lệ.");
    return { isOk: true, success: true, data, isMock: false };
  },

  /**
   * Lấy danh mục nguyên liệu từ NCC liên kết (main) hoặc đồ lưu kho (seasoning)
   */
  getIngredientOptions: async (kind = "main") => {
    const items = [];
    const limit = 100;
    let page = 1;
    let totalItems = 0;
    do {
      const response = await http.get(apiIngredientOptions(kind), {
        params: { page, limit },
        notifyOnError: false,
      });
      const result = response?.data || response;
      if (!Array.isArray(result?.items)) throw new Error("Danh mục nguyên liệu trả về không hợp lệ.");
      items.push(...result.items);
      totalItems = result.pagination?.totalItems ?? items.length;
      if (result.items.length === 0) break;
      page += 1;
    } while (items.length < totalItems);
    return { isOk: true, success: true, data: items, isMock: false };
  },

  /**
   * Lấy danh sách nhóm suất ăn (Portion Groups)
   */
  getPortionGroups: async (menuDayId, mealType = "") => {
    try {
      const response = await http.get(apiPortionGroups(menuDayId, mealType), {
        notifyOnError: false,
      });
      return {
        isOk: true,
        success: true,
        data: response?.data || response,
        isMock: false,
      };
    } catch (err) {
      return { isOk: false, data: null, error: err.message };
    }
  },

  /**
   * Lưu nhóm suất ăn và món do Y tế chọn
   */
  savePortionGroups: async (menuDayId, mealType = "", groups = []) => {
    try {
      const response = await http.put(
        apiPortionGroups(menuDayId, mealType),
        { groups },
        { notifyOnError: false },
      );
      return {
        isOk: true,
        success: true,
        data: response?.data || response,
        isMock: false,
      };
    } catch (err) {
      return { isOk: false, error: err.message };
    }
  },

  /**
   * Hồ sơ duyệt thực đơn tuần cho Ban Giám Hiệu
   */

  /** Nhận xét BGH gần nhất cho yêu cầu sửa cả tuần. */
  /** Toàn bộ các lần BGH yêu cầu chỉnh sửa của một thực đơn tuần, mới nhất trước. */
  getRevisionReviewHistory: async (menuId) => {
    const items = [];
    for (let page = 1; page <= 10; page += 1) {
      const response = await http.get(apiMenuReviews(menuId), {
        params: { page, limit: 50 },
        notifyOnError: false,
      });
      if (!Array.isArray(response?.data?.items)) {
        throw new Error("Không tải được nhận xét của Ban Giám hiệu.");
      }
      items.push(...response.data.items);
      if (!response.data.pagination?.hasNext) break;
    }
    return items
      .filter((item) => item.decision === "REVISION_REQUESTED")
      .sort((a, b) => String(b.reviewedAt).localeCompare(String(a.reviewedAt)));
  },

  getLatestRevisionReview: async (menuId) => {
    const response = await http.get(apiMenuReviews(menuId), {
      params: { page: 1, limit: 20 },
      notifyOnError: false,
    });
    if (!Array.isArray(response?.data?.items)) {
      throw new Error("Không tải được lý do yêu cầu chỉnh sửa.");
    }
    return response.data.items.find((item) =>
      item.decision === "REVISION_REQUESTED" && !item.menuDayId
    ) || null;
  },

  /**
   * Mọi thực đơn đã gửi của một tuần kèm chi tiết, trong một lần gọi.
   * date: ngày bất kỳ trong tuần (YYYY-MM-DD); bỏ trống để BE chọn tuần mặc định.
   * Trả về { weekStartDate, weekEndDate, weekNumber, weeks[], menus[] }
   */
  getApprovalWeek: async (date) => {
    const response = await http.get(apiGetMenuApprovalWeek, { params: date ? { date } : {} })
    return response?.data || response
  },

  /**
   * Quyết định cho cả tuần (body: { decision: "APPROVED" | "REVISION_REQUESTED", feedback? })
   */
  reviewMenu: (menuId, body) => http.post(apiReviewMenu(menuId), body),
};

export default MenuService;
