/**
 * v2.1 (E16–E19): Phần "Truy xuất thực phẩm" ở trang chi tiết, dùng `GET /:id/food-trace`.
 * Quy tắc hiển thị giống nhau cho ATTP, BGH, giáo viên, phụ huynh. Module thuần để kiểm thử.
 */

export const FOOD_TRACE_MODE = {
  /** Chưa có kết quả (hoặc bữa chưa có kết luận): liệt kê mọi thực phẩm trong phạm vi. */
  ALL_ITEMS: "ALL_ITEMS",
  /** E18: bữa không có vấn đề, chỉ một dòng. */
  NO_ISSUE: "NO_ISSUE",
  /** E18: chỉ lỗi bếp, có mô tả, không có danh sách truy xuất. */
  KITCHEN_ONLY: "KITCHEN_ONLY",
  /** E17/E18: danh sách nguyên liệu có vấn đề (kèm dòng lỗi bếp nếu có). */
  HAS_ISSUE: "HAS_ISSUE",
}

export const FOOD_TRACE_TEXT = {
  noIssue: "Bữa ăn không có vấn đề",
  kitchenFault: "Bữa ăn có vấn đề do chế biến hoặc bảo quản tại bếp",
  hasIssue: "Bữa ăn có vấn đề",
}

const asArray = value => (Array.isArray(value) ? value : [])
const asText = value => (typeof value === "string" ? value.trim() : "")

function normalizeItem(item, index) {
  const supplier = item?.supplier && typeof item.supplier === "object" ? item.supplier : null
  const source =
    item?.sourceFacility && typeof item.sourceFacility === "object" ? item.sourceFacility : null
  const delivery = item?.delivery && typeof item.delivery === "object" ? item.delivery : null
  const lotCode = asText(item?.lotCode)
  const cookingBatchCode = asText(item?.cookingBatchCode)
  return {
    key: [lotCode, asText(item?.dishName), cookingBatchCode, supplier?.id || "", index].join("|"),
    ingredientName: asText(item?.ingredientName) || "Nguyên liệu",
    lotCode: lotCode || null,
    dishName: asText(item?.dishName) || null,
    cookingBatchCode: cookingBatchCode || null,
    delivery: delivery
      ? { code: asText(delivery.code) || null, deliveredAt: delivery.deliveredAt || null }
      : null,
    supplier: supplier ? { id: supplier.id || null, name: asText(supplier.name) || null } : null,
    sourceFacility: source
      ? {
          id: source.id || null,
          name: asText(source.name) || null,
          facilityCode: asText(source.facilityCode) || null,
        }
      : null,
  }
}

function normalizeMeal(meal) {
  const fault = meal?.kitchenFault
  const conclusion =
    meal?.conclusion === "HAS_ISSUE" || meal?.conclusion === "NO_ISSUE" ? meal.conclusion : null
  return {
    key: `${meal?.mealDate || ""}::${meal?.schoolMealId || ""}`,
    mealDate: meal?.mealDate || null,
    schoolMealId: meal?.schoolMealId || null,
    mealName: asText(meal?.mealName) || "Bữa ăn",
    conclusion,
    kitchenFault:
      fault && typeof fault === "object" ? { description: asText(fault.description) } : null,
    items: asArray(meal?.items).map(normalizeItem),
  }
}

export function normalizeFoodTrace(payload) {
  const data = payload && typeof payload === "object" ? payload : {}
  return {
    hasResult: Boolean(data.hasResult),
    meals: asArray(data.meals).map(normalizeMeal),
  }
}

/**
 * Quyết định cách hiển thị một bữa:
 * - chưa có kết quả hoặc bữa chưa có kết luận (phiếu cũ) → liệt kê mọi thực phẩm;
 * - NO_ISSUE → chỉ "Bữa ăn không có vấn đề";
 * - HAS_ISSUE chỉ có lỗi bếp → dòng lỗi bếp + mô tả, không có danh sách;
 * - HAS_ISSUE có lô bị chọn → (dòng lỗi bếp nếu có) + danh sách nguyên liệu có vấn đề.
 */
export function foodTraceMealView(meal, hasResult) {
  const items = asArray(meal?.items)
  const kitchenFault = meal?.kitchenFault || null

  if (!hasResult || !meal?.conclusion) {
    return {
      mode: FOOD_TRACE_MODE.ALL_ITEMS,
      headline: null,
      tone: "muted",
      kitchenFault: null,
      items,
    }
  }

  if (meal.conclusion === "NO_ISSUE") {
    return {
      mode: FOOD_TRACE_MODE.NO_ISSUE,
      headline: FOOD_TRACE_TEXT.noIssue,
      tone: "success",
      kitchenFault: null,
      items: [],
    }
  }

  if (items.length === 0) {
    return {
      mode: FOOD_TRACE_MODE.KITCHEN_ONLY,
      headline: kitchenFault ? FOOD_TRACE_TEXT.kitchenFault : FOOD_TRACE_TEXT.hasIssue,
      tone: "danger",
      kitchenFault,
      items: [],
    }
  }

  // Không có lỗi bếp thì chỉ danh sách nguyên liệu có vấn đề, không thêm dòng tiêu đề.
  return {
    mode: FOOD_TRACE_MODE.HAS_ISSUE,
    headline: kitchenFault ? FOOD_TRACE_TEXT.kitchenFault : null,
    tone: "danger",
    kitchenFault,
    items,
  }
}

/** "Tên cơ sở (Mã cơ sở)" hoặc null khi lô không gắn nguồn cung. */
export function formatSourceFacility(source) {
  if (!source?.name) return null
  return source.facilityCode ? `${source.name} (${source.facilityCode})` : source.name
}

/** "Món · Mẻ nấu" cho cột món và mẻ nấu đã dùng. */
export function formatDishBatch(item) {
  const parts = [item?.dishName, item?.cookingBatchCode ? `Mẻ ${item.cookingBatchCode}` : null]
  return parts.filter(Boolean).join(" · ") || null
}
