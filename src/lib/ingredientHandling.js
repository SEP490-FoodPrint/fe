import {
  DRY_STOCK_KIND_LABELS,
  HANDLING_KIND_OPTIONS,
  HANDLING_TYPE_LABELS,
} from "src/constants/ui"

/**
 * Giá trị gộp của loại nguyên liệu trong state FE:
 * "DIRECT_USE" | "DRY_STOCK:DRY_GOODS" | "DRY_STOCK:SEASONING" | "" (chưa chọn).
 * Dòng cũ DRY_STOCK chưa có dryStockKind trả về "" để bắt chọn lại trước khi lưu.
 */
export const toHandlingKind = (item) => {
  if (!item) return ""
  if (item.handlingType === "DIRECT_USE") return "DIRECT_USE"
  if (item.handlingType === "DRY_STOCK" && DRY_STOCK_KIND_LABELS[item.dryStockKind])
    return `DRY_STOCK:${item.dryStockKind}`
  return ""
}

/** Tách giá trị gộp thành `{ handlingType, dryStockKind }` để gửi API (DIRECT_USE → dryStockKind null). */
export const fromHandlingKind = (kind) => {
  if (!kind) return { handlingType: null, dryStockKind: null }
  const [handlingType, dryStockKind = null] = kind.split(":")
  return { handlingType, dryStockKind: handlingType === "DRY_STOCK" ? dryStockKind : null }
}

/**
 * Nhãn loại nguyên liệu. Nhận giá trị gộp hoặc object `{ handlingType, dryStockKind }`
 * (kể cả `changes[].from/to` từ BE). Chưa có loại → "Chưa chọn";
 * đồ lưu kho cũ chưa có loại con → "Lưu kho".
 */
export const handlingText = (value) => {
  const kind = typeof value === "string" ? value : toHandlingKind(value)
  const option = HANDLING_KIND_OPTIONS.find((item) => item.value === kind)
  if (option) return option.label
  const handlingType = typeof value === "string" ? value : value?.handlingType
  return HANDLING_TYPE_LABELS[handlingType] || "Chưa chọn"
}

/** Map ingredientId → giá trị gộp ("" khi chưa chọn) từ các dòng hợp đồng. */
export const toHandlingMap = (items = []) =>
  Object.fromEntries(items.map((item) => [item.ingredientId, toHandlingKind(item)]))

/** Các nguyên liệu đã chọn nhưng chưa có loại; form không được lưu khi còn dòng này. */
export const missingHandling = (ingredientIds, handling) =>
  ingredientIds.filter((id) => !handling[id])

/** Payload `items` cho POST/PUT /supplier-contracts (hỗ trợ tùy chọn sourceFacilityIds[]). */
export const contractItems = (ingredientIds, handling, sourcesByIngredient = null) =>
  ingredientIds.map((ingredientId) => {
    const base = {
      ingredientId,
      ...fromHandlingKind(handling[ingredientId]),
    }
    if (sourcesByIngredient && Array.isArray(sourcesByIngredient[ingredientId])) {
      base.sourceFacilityIds = [...new Set(sourcesByIngredient[ingredientId].filter(Boolean))]
    }
    return base
  })

/**
 * Danh sách thay đổi giữa loại hiện tại và bản nháp đang sửa (chỉ dòng đổi thật).
 * `from`/`to` cùng dạng object với `changes[]` BE trả về; `from` null khi chưa có loại.
 */
export const handlingChanges = (items, draft) =>
  items
    .filter(
      (item) =>
        draft[item.ingredientId] &&
        draft[item.ingredientId] !== toHandlingKind(item),
    )
    .map((item) => ({
      ingredientId: item.ingredientId,
      name: item.name,
      from: item.handlingType
        ? { handlingType: item.handlingType, dryStockKind: item.dryStockKind ?? null }
        : null,
      to: fromHandlingKind(draft[item.ingredientId]),
    }))

/** Dòng lưu kho cũ chưa có loại con (Gia vị / Đồ khô) mà bản nháp vẫn chưa chọn; phải chọn trước khi lưu. */
export const dryStockMissingKind = (items, draft) =>
  items
    .filter((item) => item.handlingType === "DRY_STOCK" && !draft[item.ingredientId])
    .map((item) => item.ingredientId)

/** Body `items` của PUT ingredient-handling: `{ ingredientId, handlingType, dryStockKind }`. */
export const handlingPayload = (changes) =>
  changes.map(({ ingredientId, to }) => ({ ingredientId, ...to }))

/** Nhãn loại con của đồ lưu kho ("Gia vị" / "Đồ khô"), không có thì "". */
export const dryStockKindText = (kind) => DRY_STOCK_KIND_LABELS[kind] || ""

/**
 * Lọc theo loại kho dùng chung cho danh mục / màn kho.
 * filter: "all" | "DIRECT_USE" | "DRY_STOCK" (mọi đồ lưu kho) | "DRY_STOCK:SEASONING" | "DRY_STOCK:DRY_GOODS".
 */
export const matchesHandlingFilter = (item, filter) => {
  if (!filter || filter === "all") return true
  if (filter === "DIRECT_USE" || filter === "DRY_STOCK") return item.handlingType === filter
  return toHandlingKind(item) === filter
}

/** Lọc chỉ theo loại con của đồ lưu kho (màn kho): "all" | "SEASONING" | "DRY_GOODS". */
export const matchesDryStockKind = (item, kind) =>
  !kind || kind === "all" || item.dryStockKind === kind
