/** Chỉ sửa được thực đơn chưa gửi (DRAFT) hoặc bị BGH trả về; chờ duyệt và đã duyệt chỉ xem (khớp BE). */
export const EDITABLE_MENU_STATUSES = ["DRAFT", "REVISION_REQUIRED", "REVISION_REQUESTED"]

export const isMenuEditable = (status) => EDITABLE_MENU_STATUSES.includes(status)

/** Chỉ xóa được thực đơn bản nháp chưa từng gửi duyệt (khớp điều kiện DELETE /api/v1/menus/:id ở BE). */
export const isDraftMenuDeletable = (menu) => {
  if (!menu) return false
  const effectiveStatus = menu.weeklyStatus || menu.status
  return effectiveStatus === "DRAFT" && !menu.submittedAt && !(Number(menu.reviewCount) > 0)
}

export const MENU_PENDING_LOCK_MESSAGE = "Thực đơn đang chờ BGH duyệt, chưa sửa được."
