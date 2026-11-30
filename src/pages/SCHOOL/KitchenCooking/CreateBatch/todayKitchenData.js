/**
 * todayKitchenData – helper dùng chung cho CreateBatch và CreateBatchSeparate.
 * Tải dữ liệu chế biến hôm nay: thực đơn đã duyệt, các lô có sẵn, nhu cầu bữa.
 * Kết nối 100% API thực tế, không dùng Mock Data fallback.
 */
import MenuService from "src/services/MenuService";
import KitchenService from "src/services/KitchenService";
import { formatLargeQuantity } from "src/utils/quantity";
import { splitRoundBatches } from "./roundBatches";

/**
 * @param {string} todayISO  Ngày hôm nay dạng "YYYY-MM-DD"
 * @param {AbortSignal|null} signal  Abort signal từ caller
 * @param {object} [opts]
 * @param {string} [opts.menuId]  Lọc theo menuId (grade-scoped). Nếu không có thì lấy toàn trường.
 * @returns {{ pending: object[], batches: object[], mealRequirements: object, hasApprovedMenu: boolean } | null}
 */
export async function loadTodayKitchenData(todayISO, signal, { menuId } = {}) {
  const [scheduleRes, batchesRes] = await Promise.all([
    MenuService.getWeekSchedule(todayISO, menuId ? { menuId } : {}),
    KitchenService.getAllBatches({ date: todayISO }),
  ]);

  if (signal?.aborted) return null;

  const dayIds = new Set(
    (scheduleRes?.data?.days || []).map((day) => day.menuDayId).filter(Boolean)
  );
  const existingBatches = (batchesRes?.items || []).filter(
    (batch) => dayIds.size === 0 || dayIds.has(batch.menuDayId)
  );
  const todayDay = scheduleRes?.data?.days?.find((d) => d.date === todayISO);
  const demandByMeal = {};
  const allTodayDishes = [];
  const approved =
    todayDay?.status === "APPROVED" && Boolean(todayDay.meals);

  if (todayDay?.status === "APPROVED" && todayDay.meals) {
    await Promise.all(
      ["LUNCH", "AFTERNOON"]
        .filter(
          (type) =>
            (todayDay.meals[type]?.allDishes || todayDay.meals[type]?.dishes || []).length
        )
        .map(async (type) => {
          demandByMeal[type] = await MenuService.getMealRequirements(
            todayDay.menuDayId,
            type
          );
        })
    );

    const lunchDishes =
      todayDay.meals.LUNCH?.allDishes || todayDay.meals.LUNCH?.dishes || [];
    lunchDishes.forEach((d, idx) => {
      allTodayDishes.push({
        id: d.id || d.dishId || `dish-lunch-${idx}`,
        dishId: d.dishId || d.id,
        menuDayId: todayDay.menuDayId,
        mealType: "lunch",
        mealName: "Bữa trưa",
        name: d.name,
        portionStandard: demandByMeal.LUNCH?.dishPortions?.[d.dishId || d.id] ?? 0,
        unfinalizedClasses: demandByMeal.LUNCH?.unfinalizedClasses || [],
        ingredients: d.ingredients || [],
      });
    });

    const afternoonDishes =
      todayDay.meals.AFTERNOON?.allDishes || todayDay.meals.AFTERNOON?.dishes || [];
    afternoonDishes.forEach((d, idx) => {
      allTodayDishes.push({
        id: d.id || d.dishId || `dish-afternoon-${idx}`,
        dishId: d.dishId || d.id,
        menuDayId: todayDay.menuDayId,
        mealType: "afternoon",
        mealName: "Bữa xế",
        name: d.name,
        portionStandard:
          demandByMeal.AFTERNOON?.dishPortions?.[d.dishId || d.id] ?? 0,
        unfinalizedClasses: demandByMeal.AFTERNOON?.unfinalizedClasses || [],
        ingredients: d.ingredients || [],
      });
    });
  }

  // Chuẩn hoá lô từ API (hỗ trợ cả dishId legacy lẫn dishes[] mới)
  const formattedBatches = existingBatches.map((b) => {
    const batchDishIds =
      Array.isArray(b.dishes) && b.dishes.length > 0
        ? b.dishes.map((d) => d.dishId).filter(Boolean)
        : b.dishId
          ? [b.dishId]
          : [];
    const dishes =
      Array.isArray(b.dishes) && b.dishes.length > 0
        ? b.dishes
        : b.dishId
          ? [
              {
                dishId: b.dishId,
                name: b.Dish?.name || b.dishName,
                plannedPortions: b.plannedPortions,
              },
            ]
          : [];
    const primaryDishId = batchDishIds[0] || null;

    const dishName =
      Array.isArray(b.dishes) && b.dishes.length > 0
        ? b.dishes.map((d) => d.name).filter(Boolean).join(", ")
        : b.Dish?.name || b.dishName || "";

    const mealType =
      String(b.mealType || "").toLowerCase() === "afternoon"
        ? "afternoon"
        : "lunch";
    const mealName = mealType === "afternoon" ? "Bữa xế" : "Bữa trưa";
    const matchedDish = allTodayDishes.find(
      (d) =>
        batchDishIds.some((id) => id === d.dishId || id === d.id) &&
        d.mealType === mealType
    );

    // Gộp cookingBatchLots từ batch-level và dish-level, không trùng lặp
    const allLots = [
      ...(b.cookingBatchLots || []),
      ...dishes.flatMap((d) =>
        (d.cookingBatchLots || []).map((lot) => ({
          ...lot,
          dishId: lot.dishId || d.dishId,
          dishName: d.name,
        }))
      ),
    ];
    const uniqueLots = [
      ...new Map(
        allLots.map((lot) => [
          `${lot.dishId || ""}:${lot.ingredientLotId || lot.id}`,
          lot,
        ])
      ).values(),
    ];

    return {
      id: b.id,
      batchNumber: b.batchNumber ?? null,
      batchCode: b.batchCode || "",
      dishId: primaryDishId,
      batchDishIds,
      dishes,
      dishName,
      name: dishName,
      mealType,
      mealName,
      portionStandard: b.plannedPortions || matchedDish?.portionStandard || 0,
      plannedPortions: b.plannedPortions || 0,
      status: b.status || "UNCONFIRMED",
      confirmedAt: b.confirmedAt,
      completedAt: b.completedAt,
      cookingModeApplied: b.cookingModeApplied,
      retainedFoodSamples:
        b.retainedFoodSamples || b.RetainedFoodSample || [],
      ingredients:
        uniqueLots.length > 0
          ? uniqueLots.map((lot, idx) => ({
              id: lot.ingredientLotId || idx,
              name:
                lot.ingredientName ||
                lot.IngredientLot?.DeliveryItem?.SupplyRequestItem
                  ?.IngredientEntry?.Ingredient?.name ||
                lot.name ||
                `Lô #${idx + 1}`,
              code: lot.lotCode || lot.IngredientLot?.lotCode || "",
              supplierName: lot.supplierName || "",
              amount: lot.quantityUsed
                ? formatLargeQuantity(lot.quantityUsed, lot.unit)
                : "",
              quantity: lot.quantityUsed,
              cookedQuantity: lot.cookedQuantity,
              unit: lot.unit || "kg",
              dishId: lot.dishId,
              dishName: lot.dishName,
            }))
          : matchedDish?.ingredients || [],
    };
  });

  const { pending, batches } = splitRoundBatches(formattedBatches, allTodayDishes);

  return { pending, batches, mealRequirements: demandByMeal, hasApprovedMenu: approved };
}
