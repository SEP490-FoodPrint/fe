import { mealLabel as resolveMealLabel } from "src/utils/schoolMeals";

export const COOKING_MODES = {
  COMBINE_LOTS: "Nấu chung",
  SEPARATE_BY_LOT: "Nấu riêng theo lô",
};

/**
 * Mọi thực đơn mẻ phục vụ. Mẻ nấu chung nhiều khối có `menuDayIds` từ bảng nối;
 * `menuDayId` chỉ là thực đơn chính (API cũ chưa có `menuDayIds` thì dùng nó).
 */
export function batchMenuDayIds(batch) {
  if (Array.isArray(batch?.menuDayIds) && batch.menuDayIds.length) return batch.menuDayIds;
  return batch?.menuDayId ? [batch.menuDayId] : [];
}

/** Mẻ có phục vụ thực đơn này không; mẻ không rõ thực đơn coi như phục vụ. */
export function batchServesMenu(batch, menuDayId) {
  const ids = batchMenuDayIds(batch);
  return !menuDayId || !ids.length || ids.includes(menuDayId);
}

export function getDishBatchState(batches, dishId, mealType, menuDayId) {
  const matches = (batches || []).filter(batch =>
    batch.mealType === mealType &&
    batchServesMenu(batch, menuDayId) &&
    (Array.isArray(batch.dishes) && batch.dishes.length
      ? batch.dishes.some(dish => dish.dishId === dishId)
      : batch.dishId === dishId),
  );
  return {
    isBatchCreated: matches.length > 0,
    batchCode: matches.map(batch => batch.batchCode).join(", "),
    batchId: matches[0]?.id || "",
  };
}

export function batchSampleProgress(batch) {
  const dishes = batch?.dishes?.length ? batch.dishes : batch?.dishId ? [{ dishId: batch.dishId }] : [];
  const samples = Array.isArray(batch?.retainedFoodSamples) ? batch.retainedFoodSamples : [];
  const sampledIds = new Set(samples.map((sample) => sample.dishId).filter(Boolean));
  const completed = dishes.filter((dish) => sampledIds.has(dish.dishId)).length;
  return { completed, total: dishes.length, complete: dishes.length > 0 && completed === dishes.length };
}

export function canRecordBatchSample(batch) {
  if (batch?.status !== "COMPLETED") return false;
  const dishes = batch.dishes?.length ? batch.dishes : batch.dishId ? [{dishId:batch.dishId}] : [];
  const sampled = new Set((batch.retainedFoodSamples || []).map(s => s.dishId));
  return dishes.some(dish => !sampled.has(dish.dishId));
}

export const isUuid = (str) =>
  typeof str === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    str,
  );

export const BATCH_STATUSES = {
  PENDING_APPROVAL: "Chờ duyệt",
  ROUND1_APPROVED: "Đã duyệt Đợt 1",
  ROUND2_APPROVED: "Đã duyệt Đợt 2",
  CANCELLED: "Đã hủy",
  UNCONFIRMED: "Chưa xác nhận nấu",
  CONFIRMED: "Đang nấu",
  COMPLETED: "Đã hoàn thành",
};

/**
 * Bếp đã bấm "Nấu" chưa. API mới trả `cookingStartedAt` (null = mẻ chính thức, chưa nấu);
 * API cũ chưa có trường này thì giữ cách hiểu cũ: mẻ CONFIRMED là đang nấu.
 */
export function isCookingStarted(batch) {
  return batch?.cookingStartedAt !== null;
}

function batchStatusLabel(batch) {
  if (batch.status === "CONFIRMED" && batch.cookingStartedAt !== undefined)
    return batch.cookingStartedAt ? "Đang nấu" : "Chính thức – sẵn sàng nấu";
  return batch.status === "CONFIRMED" && batch.BatchGroup?.supplyRoundId
    ? "Chính thức – sẵn sàng nấu"
    : BATCH_STATUSES[batch.status] || "Chưa xác định";
}

export const EMPTY_BATCH_FILTERS = {
  search: "",
  academicYear: "2026-2027",
  week: "current",
  startDate: "",
  endDate: "",
  mealType: "",
  cookingModeApplied: "",
  status: "",
};

export function localDateISO(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function buildPlanBatchPayload(selectedDish, selectedMeal = "") {
  const fallbackMeal =
    selectedMeal && String(selectedMeal).toLowerCase() !== "all" ? selectedMeal : "";
  const mealType = String(selectedDish?.mealType || fallbackMeal || "LUNCH")
    .trim()
    .toUpperCase();
  return {
    dishId: selectedDish?.dishId || selectedDish?.id,
    menuDayId: selectedDish?.menuDayId,
    mealType,
  };
}

export function batchQuery(filters = {}) {
  const query = {
    page: Number(filters.page) || 1,
    limit: Number(filters.limit) || 10,
  };
  if (
    !Number.isSafeInteger(query.page) ||
    query.page < 1 ||
    !Number.isSafeInteger(query.limit) ||
    query.limit < 1 ||
    query.limit > 100
  ) {
    throw new Error("Phân trang không hợp lệ.");
  }
  const search = (filters.search || "").trim();
  if (search.length > 100)
    throw new Error("Từ khóa tìm kiếm tối đa 100 ký tự.");
  if (search) query.search = search;
  if (filters.startDate) query.startDate = filters.startDate;
  if (filters.endDate) query.endDate = filters.endDate;
  if (filters.date) query.date = filters.date;
  if (filters.hasSample !== undefined) {
    if (typeof filters.hasSample !== "boolean")
      throw new Error("Bộ lọc mẫu lưu không hợp lệ.");
    query.hasSample = String(filters.hasSample);
  }
  if (filters.mealType) {
    const mealType = String(filters.mealType).trim();
    if (!mealType)
      throw new Error("Bữa ăn không hợp lệ.");
    query.mealType = mealType;
  }
  if (filters.cookingModeApplied) {
    if (!COOKING_MODES[filters.cookingModeApplied])
      throw new Error("Phương thức chế biến không hợp lệ.");
    query.cookingModeApplied = filters.cookingModeApplied;
  }
  if (filters.status) {
    if (!BATCH_STATUSES[filters.status])
      throw new Error("Trạng thái lô không hợp lệ.");
    query.status = filters.status;
  }
  return query;
}

export function schoolClock(value) {
  if (!value) return "";
  return String(value).match(/(?:^|T)(\d{2}:\d{2})/)?.[1] || "";
}

export function adaptCookingBatch(batch, meals = []) {
  const rawDate =
    typeof batch.MenuDay?.menuDate === "string"
      ? batch.MenuDay.menuDate.slice(0, 10)
      : "";
  const dateLabel = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate.split("-").reverse().join("/")
    : "Chưa có ngày";
  const mealLabel = batch.mealType
    ? resolveMealLabel(batch.mealType, meals, batch.mealName || "")
    : "Chưa có bữa ăn";

  const batchGroupId = batch.batchGroupId || batch.BatchGroup?.id || null;
  const batchGroupCode = batch.BatchGroup?.batchCode || "";

  const rawDishes = Array.isArray(batch.dishes) ? batch.dishes : [];
  const dishes = rawDishes.map((d) => {
    const dishObj = d.Dish || {};
    const entries = dishObj.dishIngredientEntries || d.dishIngredientEntries || dishObj.lines || d.lines || [];
    const mainIngredients = entries
      .filter((e) => e.ingredientRole === "MAIN")
      .map((e) => ({
        name: e.IngredientEntry?.Ingredient?.name || e.Ingredient?.name || e.name || "Nguyên liệu chính",
        requiredQuantity: e.requiredQuantity != null ? String(e.requiredQuantity) : (e.quantityPerPortion != null ? String(e.quantityPerPortion) : null),
        unit: e.unit || "g",
      }));
    const seasonings = entries
      .filter((e) => e.ingredientRole === "SEASONING")
      .map((e) => ({
        name: e.IngredientEntry?.Ingredient?.name || e.Ingredient?.name || e.name || "Gia vị",
        requiredQuantity: e.requiredQuantity != null ? String(e.requiredQuantity) : (e.portionQty != null ? String(e.portionQty) : null),
        unit: e.unit || "g",
      }));

    return {
      dishId: d.dishId || d.id,
      name: d.name || dishObj.name || "Món ăn",
      plannedPortions: d.plannedPortions ?? batch.plannedPortions,
      sampleQuantity: d.sampleQuantity ?? null,
      sampleUnit: d.sampleUnit ?? null,
      sampleRatio: d.sampleRatio ?? null,
      standardQuantitySnapshot: d.standardQuantitySnapshot ?? null,
      cookingBatchLots: d.cookingBatchLots || [],
      mainIngredients,
      seasonings,
    };
  });

  let dishName = batch.Dish?.name || "";
  if (dishes.length > 0) {
    dishName = dishes
      .map((d) => d.name)
      .filter(Boolean)
      .join(", ");
  }
  if (!dishName) dishName = "Chưa có tên món";

  const samples = Array.isArray(batch.retainedFoodSamples)
    ? batch.retainedFoodSamples
    : batch.retainedFoodSample
      ? [batch.retainedFoodSample]
      : [];

  const totalDishesCount = dishes.length || 1;
  const sampledDishesCount = samples.length;
  const hasSample = sampledDishesCount > 0;
  const allSamplesDone =
    totalDishesCount > 1 ? sampledDishesCount >= totalDishesCount : hasSample;

  let sampleLabel = "Chưa lưu mẫu";
  if (hasSample) {
    if (totalDishesCount > 1) {
      if (allSamplesDone) {
        sampleLabel = `Đã lưu đủ (${sampledDishesCount}/${totalDishesCount} món)`;
      } else {
        sampleLabel = `Đã lưu ${sampledDishesCount}/${totalDishesCount} món`;
      }
    } else {
      const sample = samples[0];
      sampleLabel =
        { STORED: "Đã lưu mẫu (24h)", DISPOSED: "Đã hủy mẫu" }[
          sample?.status
        ] || "Đã lưu mẫu (24h)";
    }
  }

  return {
    id: batch.id,
    code: batch.batchCode || "—",
    batchNumber: batch.batchNumber ?? null,
    batchGroupId,
    batchGroupCode,
    dishes,
    dishName,
    dateLabel,
    mealType: batch.mealType,
    mealLabel,
    timeTag: `${dateLabel} · ${mealLabel}`,
    cookingModeApplied: batch.cookingModeApplied,
    methodLabel: COOKING_MODES[batch.cookingModeApplied] || "Chưa xác định",
    methodType:
      batch.cookingModeApplied === "COMBINE_LOTS"
        ? "common"
        : batch.cookingModeApplied === "SEPARATE_BY_LOT"
          ? "separate"
          : "unknown",
    plannedPortions: batch.plannedPortions,
    portion: Number.isFinite(batch.plannedPortions)
      ? `${batch.plannedPortions.toLocaleString("vi-VN")} suất`
      : "Chưa có số suất",
    sampleLabel,
    hasSample,
    allSamplesDone,
    totalDishesCount,
    sampledDishesCount,
    retainedFoodSamples: samples,
    status: batch.status,
    statusLabel: batchStatusLabel(batch),
    statusType:
      { UNCONFIRMED: "muted", CONFIRMED: "warning", COMPLETED: "success" }[
        batch.status
      ] || "muted",
    note: batch.note || "",
    createdAt: batch.createdAt,
    confirmedAt: batch.confirmedAt,
    cookingStartedAt: batch.cookingStartedAt,
    completedAt: batch.completedAt,
  };
}

export function adaptBatchDetail(batch, meals = []) {
  if (!batch) return null;
  const rawDate =
    typeof batch.MenuDay?.menuDate === "string"
      ? batch.MenuDay.menuDate.slice(0, 10)
      : "";
  const menuDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate.split("-").reverse().join("/")
    : "Chưa có ngày";
  const mealType = batch.mealType
    ? resolveMealLabel(batch.mealType, meals, batch.mealName || "")
    : "Chưa có bữa ăn";
  const method =
    batch.cookingModeApplied === "SEPARATE_BY_LOT" ? "SEPARATE" : "COMMON";

  const formatDateTime = (val) => {
    if (!val) return null;
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  const formatTimeOnly = (val) => {
    if (!val) return null;
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  const status = batch.status === "DRAFT" ? "UNCONFIRMED" : batch.status;

  const rawDishes = Array.isArray(batch.dishes) ? batch.dishes : [];
  const dishes = rawDishes.map((d) => {
    const dishObj = d.Dish || {};
    const entries = dishObj.dishIngredientEntries || d.dishIngredientEntries || dishObj.lines || d.lines || [];
    const mainIngredients = entries
      .filter((e) => e.ingredientRole === "MAIN")
      .map((e) => ({
        name: e.IngredientEntry?.Ingredient?.name || e.Ingredient?.name || e.name || "Nguyên liệu chính",
        requiredQuantity: e.requiredQuantity != null ? String(e.requiredQuantity) : (e.quantityPerPortion != null ? String(e.quantityPerPortion) : null),
        unit: e.unit || "g",
      }));
    const seasonings = entries
      .filter((e) => e.ingredientRole === "SEASONING")
      .map((e) => ({
        name: e.IngredientEntry?.Ingredient?.name || e.Ingredient?.name || e.name || "Gia vị",
        requiredQuantity: e.requiredQuantity != null ? String(e.requiredQuantity) : (e.portionQty != null ? String(e.portionQty) : null),
        unit: e.unit || "g",
      }));

    return {
      dishId: d.dishId || d.id,
      name: d.name || dishObj.name || "Món ăn",
      plannedPortions: d.plannedPortions ?? batch.plannedPortions,
      sampleQuantity: d.sampleQuantity ?? null,
      sampleUnit: d.sampleUnit ?? null,
      sampleRatio: d.sampleRatio ?? null,
      standardQuantitySnapshot: d.standardQuantitySnapshot ?? null,
      cookingBatchLots: d.cookingBatchLots || [],
      mainIngredients,
      seasonings,
    };
  });

  let dishName = batch.Dish?.name || "";
  if (dishes.length > 0) {
    dishName = dishes
      .map((d) => d.name)
      .filter(Boolean)
      .join(", ");
  }
  if (!dishName) dishName = "Chưa có tên món";

  const samples = Array.isArray(batch.retainedFoodSamples)
    ? batch.retainedFoodSamples
    : batch.retainedFoodSample
      ? [batch.retainedFoodSample]
      : [];

  const combinedLots =
    batch.cookingBatchLots && batch.cookingBatchLots.length > 0
      ? batch.cookingBatchLots
      : dishes.flatMap((d) =>
          (d.cookingBatchLots || []).map((lot) => ({
            ...lot,
            dishName: d.name,
          })),
        );

  const ingredients = combinedLots.map((lot, idx) => {
    const rawExpiry =
      lot.IngredientLot?.expiryDate ||
      lot.expirationDate ||
      lot.expiryDate;
    const expiryDate = rawExpiry ? formatDateTime(rawExpiry) || String(rawExpiry) : "—";

    const ingredientName =
      lot.IngredientLot?.DeliveryItem?.SupplyRequestItem?.IngredientEntry?.Ingredient?.name ||
      lot.IngredientLot?.IngredientEntry?.Ingredient?.name ||
      lot.Ingredient?.name ||
      lot.ingredientName ||
      lot.name ||
      "—";

    const lotCode =
      lot.IngredientLot?.lotCode ||
      lot.lotCode ||
      "—";

    const supplierName =
      lot.supplierName ||
      lot.IngredientLot?.DeliveryItem?.SupplyRequestItem?.IngredientEntry?.Ingredient?.Supplier?.name ||
      lot.IngredientLot?.DeliveryItem?.Ingredient?.Supplier?.name ||
      "";

    const qty = lot.quantityUsed != null ? String(lot.quantityUsed) : (lot.quantity != null ? String(lot.quantity) : "—");
    const unit = lot.unit || "kg";

    return {
      id: lot.ingredientLotId || idx + 1,
      dishId: lot.dishId,
      dishName: lot.dishName,
      name: ingredientName,
      lotCode,
      supplierName,
      quantity: qty,
      // Thành phẩm dự kiến từ lượng sống đã lấy (backend áp tỷ lệ hao hụt hiện tại)
      cookedQuantity: lot.cookedQuantity != null ? String(lot.cookedQuantity) : null,
      unit,
      expiryDate,
    };
  });

  return {
    id: batch.id,
    code: batch.batchCode || batch.id,
    batchNumber: batch.batchNumber ?? null,
    batchGroupId: batch.batchGroupId || batch.BatchGroup?.id || null,
    batchGroupCode: batch.BatchGroup?.batchCode || "",
    status,
    statusLabel: batchStatusLabel({ ...batch, status }),
    dishName,
    dishes,
    dishCategory: "Món ăn bán trú",
    menuDate,
    mealType,
    mealLabel: mealType,
    // Giờ phục vụ lấy từ cấu hình trường (KitchenService.getContext) ở màn chi tiết.
    servingTime: null,
    portions: Number.isFinite(batch.plannedPortions)
      ? batch.plannedPortions
      : 0,
    method,
    cookingModeApplied: batch.cookingModeApplied,
    note: batch.note || "",
    createdAt: formatDateTime(batch.createdAt) || "Chưa ghi nhận",
    confirmedAt: formatDateTime(batch.confirmedAt),
    completedAt: formatTimeOnly(batch.completedAt),
    completedAtFull: formatDateTime(batch.completedAt),
    ingredients,
    retainedFoodSamples: samples,
    // Khóa sửa sau niêm phong (mẻ đã hoàn thành); null với backend chưa trả cờ.
    seal: batch.seal ?? null,
    rawBatchLots: batch.cookingBatchLots || [],
    rawMealSeasonings: batch.mealSeasonings || [],
    // UC 22-1: cách lấy mẫu của mẻ theo đợt giao và phần thừa Đợt 1 của cùng bữa – món.
    sampleStrategy: batch.sampleStrategy || null,
    supplyBatchNo: batch.supplyBatchNo ?? null,
    round2Status: batch.round2Status || null,
    leftovers: Array.isArray(batch.leftovers) ? batch.leftovers : [],
  };
}

export function batchCSV(rows) {
  const escape = (value) => {
    let cell = String(value ?? "");
    if (/^[\s]*[=+\-@]/.test(cell)) cell = `'${cell}`;
    return `"${cell.replace(/"/g, '""')}"`;
  };
  return (
    "\uFEFF" +
    [
      [
        "Mã lô",
        "Món ăn",
        "Ngày",
        "Bữa ăn",
        "Phương thức",
        "Số suất",
        "Mẫu lưu",
        "Trạng thái",
      ],
      ...rows.map((row) => [
        row.code,
        row.dishName,
        row.dateLabel,
        row.mealLabel,
        row.methodLabel,
        row.plannedPortions,
        row.sampleLabel,
        row.statusLabel,
      ]),
    ]
      .map((line) => line.map(escape).join(","))
      .join("\r\n")
  );
}
