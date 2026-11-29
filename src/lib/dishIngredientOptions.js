/**
 * Lọc danh sách chọn nguyên liệu của form tạo/sửa món theo dữ liệu BE trả về
 * (`mainAllowed`, `seasoningAllowed`, `handlingType`, `dryStockKind`).
 * Không tự suy loại theo nhóm nguyên liệu hay theo tên.
 */

/** 2 tab của modal chọn nguyên liệu chính. */
export const DISH_PICKER_TABS = [
  { id: "daily", label: "Đồ cần nhập hàng ngày" },
  { id: "stock", label: "Đồ có trong kho" },
]

/** Tab của một dòng: DIRECT_USE → "daily", DRY_STOCK + DRY_GOODS → "stock", còn lại không thuộc tab nào. */
export const dishPickerTab = (option) => {
  if (option?.handlingType === "DIRECT_USE") return "daily"
  if (option?.handlingType === "DRY_STOCK" && option.dryStockKind === "DRY_GOODS") return "stock"
  return null
}

/** Nguyên liệu chính chia theo tab; chỉ gồm dòng `mainAllowed`. */
export const dishMainOptionsByTab = (options = []) => {
  const tabs = { daily: [], stock: [] }
  options.forEach((option) => {
    const tab = option.mainAllowed ? dishPickerTab(option) : null
    if (tab) tabs[tab].push(option)
  })
  return tabs
}

/** Ô "Thêm gia vị từ kho" của món: chỉ dòng `seasoningAllowed`. */
export const dishSeasoningOptions = (options = []) =>
  options.filter((option) => option.seasoningAllowed)

/** Danh sách chọn gia vị chung của bữa: chỉ đồ lưu kho loại Gia vị. */
export const mealSeasoningOptions = (options = []) =>
  options.filter(
    (option) => option.handlingType === "DRY_STOCK" && option.dryStockKind === "SEASONING",
  )
