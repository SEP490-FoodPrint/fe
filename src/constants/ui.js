/**
 * UI display constants
 */
export const NO_DATA_TEXT = "Không có thông tin";

/** Loại nguyên liệu theo trường × NCC (IngredientHandlingType) */
export const HANDLING_TYPE_LABELS = {
  DRY_STOCK: "Lưu kho",
  DIRECT_USE: "Dùng ngay",
};
/** Loại con của đồ lưu kho (DryStockKind) */
export const DRY_STOCK_KIND_LABELS = {
  SEASONING: "Gia vị",
  DRY_GOODS: "Đồ khô",
};
/**
 * 3 lựa chọn loại nguyên liệu khi khai báo. `value` là giá trị gộp dùng trong state FE,
 * tách thành handlingType + dryStockKind khi gửi API (src/lib/ingredientHandling.js).
 */
export const HANDLING_KIND_OPTIONS = [
  { value: "DIRECT_USE", label: "Dùng ngay" },
  { value: "DRY_STOCK:DRY_GOODS", label: "Lưu kho – Đồ khô" },
  { value: "DRY_STOCK:SEASONING", label: "Lưu kho – Gia vị" },
];
