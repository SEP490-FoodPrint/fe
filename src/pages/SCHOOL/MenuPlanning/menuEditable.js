/** Chỉ sửa được thực đơn chưa gửi (DRAFT) hoặc bị BGH trả về; chờ duyệt và đã duyệt chỉ xem (khớp BE). */
export const EDITABLE_MENU_STATUSES = ["DRAFT", "REVISION_REQUIRED", "REVISION_REQUESTED"]

export const isMenuEditable = (status) => EDITABLE_MENU_STATUSES.includes(status)

export const MENU_PENDING_LOCK_MESSAGE = "Thực đơn đang chờ BGH duyệt, chưa sửa được."
