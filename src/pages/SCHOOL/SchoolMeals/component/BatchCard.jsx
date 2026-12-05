import React from "react"
import { Button, Chip, Paper } from "@mui/material"
import { Link as RouterLink } from "react-router-dom"
import { ArrowRight, Truck } from "lucide-react"
import ROUTER from "src/router/ROUTER"
import { NO_DATA_TEXT } from "src/constants/ui"
import styles from "./BatchCard.module.scss"

/** Thẻ hiển thị mốc giờ của một đợt nhập/nhận hàng trên timeline (chỉ đọc). */
export default function BatchCard({ batch, sr, dr, configured }) {
  return (
    <Paper
      variant="outlined"
      className={`${styles.card} ${configured ? styles.configured : styles.unconfigured}`}
    >
      <div className={styles.main}>
        <div className={styles.header}>
          <span className={styles.iconWrap} aria-hidden="true">
            <Truck size={16} />
          </span>
          <span className={styles.title}>
            {configured ? `Đợt ${batch}` : `Đợt ${batch} chưa cấu hình`}
          </span>
          {!configured && (
            <Chip
              size="small"
              label="Chưa có giờ giao"
              className={styles.unconfiguredChip}
            />
          )}
        </div>
        {configured ? (
          <div className={styles.milestones}>
            <span>
              Bắt đầu tạo đơn <strong>{sr ?? NO_DATA_TEXT}</strong>
            </span>
            <ArrowRight size={14} className={styles.arrow} aria-hidden="true" />
            <span>
              Giao xong <strong>{dr}</strong>
            </span>
          </div>
        ) : (
          sr && (
            <div className={styles.milestones}>
              <span>
                Bắt đầu tạo đơn <strong>{sr}</strong>
              </span>
            </div>
          )
        )}
      </div>
      <div className={styles.actions}>
        <Button
          component={RouterLink}
          to={ROUTER.SCHOOL_MEAL_TIMES}
          size="small"
          variant="outlined"
          className={styles.linkBtn}
        >
          Sửa ở Khung giờ vận hành
        </Button>
      </div>
    </Paper>
  )
}
