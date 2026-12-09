import React from "react"
import { Alert, AlertTitle } from "@mui/material"
import { useMealPauses } from "./useMealPauses"
import styles from "./MealPauseBanner.module.scss"

/**
 * Cảnh báo tạm dừng bán trú ở trang đầu. Phụ huynh và nhà cung cấp chỉ thấy sau khi BGH gửi thông báo
 * (BE đã lọc); các vai trò khác của trường thấy ngay khi có đợt tạm dừng.
 */
function MealPauseBanner() {
  const pauses = useMealPauses()
  if (!pauses.length) return null
  return (
    <div className={styles.stack}>
      {pauses.map(item => (
        <Alert key={item.id} severity="warning" className={styles.notice}>
          <AlertTitle>Tạm dừng bán trú</AlertTitle>
          {item.message}
        </Alert>
      ))}
    </div>
  )
}

export default MealPauseBanner
