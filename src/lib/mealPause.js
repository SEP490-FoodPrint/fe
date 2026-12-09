// Tạm dừng bán trú: tìm đợt nghỉ của một ngày và dòng chữ hiện trên thực đơn.
export const PAUSE_LABEL = "Nghỉ bán trú"

const isoDay = value => String(value || "").slice(0, 10)

/** Đợt tạm dừng bao phủ ngày `date` (YYYY-MM-DD hoặc ISO); null nếu không có. `toDate` rỗng = nghỉ liên tục. */
export const pauseOn = (pauses, date) => {
  const day = isoDay(date)
  if (!day || !Array.isArray(pauses)) return null
  return (
    pauses.find(
      item => item.fromDate <= day && (!item.toDate || day <= item.toDate),
    ) || null
  )
}

/** "Nghỉ bán trú: Nhà trường tạm dừng bán trú để đảm bảo an toàn thực phẩm." */
export const pauseText = pause =>
  pause ? `${PAUSE_LABEL}: ${pause.reason}` : ""
