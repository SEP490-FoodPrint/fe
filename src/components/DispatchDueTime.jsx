import React from "react"
import PropTypes from "prop-types"

/** "2026-12-10T02:00:00.000Z" → "09:00" (giờ Việt Nam). */
export const vietnamClock = iso =>
  new Date(iso).toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })

/**
 * Ô "Giờ giao xong" chỉ đọc: giờ do Ban giám hiệu cấu hình ("Nhận đơn hàng đợt N"), nhà cung cấp không sửa
 * (BE specs/foodprint-updates mục 4). Dùng lớp CSS của form chứa nó.
 */
function DispatchDueTime({ id, dueAt, inputClassName, hintClassName }) {
  return (
    <>
      <input id={id} type="time" className={inputClassName} value={vietnamClock(dueAt)} readOnly disabled />
      <small className={hintClassName}>Giờ này do Ban giám hiệu cấu hình, nhà cung cấp không sửa được.</small>
    </>
  )
}

DispatchDueTime.propTypes = {
  id: PropTypes.string.isRequired,
  dueAt: PropTypes.string.isRequired,
  inputClassName: PropTypes.string,
  hintClassName: PropTypes.string,
}

export default DispatchDueTime
