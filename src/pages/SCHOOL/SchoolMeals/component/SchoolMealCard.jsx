import React from "react"
import { Button, Chip, Paper, Tooltip } from "@mui/material"
import { AlertTriangle, UtensilsCrossed } from "lucide-react"
import { formatServingWindow, mealUsageLabel } from "./schoolMealRules"
import styles from "./SchoolMealCard.module.scss"

const inUseText = "Bữa đang có trong thực đơn từ tuần này trở đi nên chưa sửa, dừng hoặc xóa được"
const defaultText = "Bữa mặc định không xóa được"

/** Thẻ hiển thị một bữa ăn trên timeline dọc. */
export default function SchoolMealCard({ meal, warnings = [], onEdit, onDelete }) {
  // Bữa đang dùng mà còn thiếu giờ vẫn sửa được để điền giờ còn trống (không đổi giờ đã có).
  const missingTime = !meal.servingStart || !meal.servingEnd
  const editBlock = meal.inUse && !missingTime ? inUseText : ""
  const deleteBlock = [meal.inUse ? inUseText : "", meal.isDefault ? defaultText : ""].filter(Boolean).join(". ")
  const hasWarnings = warnings.length > 0

  return (
    <Paper
      variant="outlined"
      className={`${styles.card} ${!meal.isActive ? styles.hiddenCard : ""} ${hasWarnings ? styles.warningCard : ""}`}
    >
      <div className={styles.main}>
        <div className={styles.header}>
          <span className={styles.iconWrap} aria-hidden="true">
            <UtensilsCrossed size={16} />
          </span>
          <span className={styles.name}>{meal.name}</span>
          {meal.isDefault && <Chip size="small" label="Mặc định" className={styles.defaultChip} />}
          {!meal.isActive && <Chip size="small" label="Ngừng hoạt động" className={styles.hiddenChip} />}
          <span className={`${styles.usageBadge} ${meal.inUse ? styles.usageActive : styles.usageIdle}`}>
            {mealUsageLabel(meal.inUse)}
          </span>
        </div>

        <div className={styles.meta}>
          <span className={styles.metaItem}>
            <span className={styles.metaLabel}>Khung giờ:</span>{" "}
            <strong className={styles.metaValue}>{formatServingWindow(meal)}</strong>
          </span>
        </div>

        {hasWarnings && (
          <div className={styles.warnings}>
            {warnings.map((text, index) => (
              <span key={index} className={styles.warningBadge}>
                <AlertTriangle size={14} aria-hidden="true" />
                <span>{text}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className={styles.actions}>
        <Tooltip title={editBlock} describeChild>
          <span tabIndex={editBlock ? 0 : undefined}>
            <Button size="small" variant="outlined" disabled={Boolean(editBlock)} onClick={() => onEdit(meal)}>
              Sửa
            </Button>
          </span>
        </Tooltip>
        <Tooltip title={deleteBlock} describeChild>
          <span tabIndex={deleteBlock ? 0 : undefined}>
            <Button size="small" variant="outlined" color="error" disabled={Boolean(deleteBlock)} onClick={() => onDelete(meal)}>
              Xóa
            </Button>
          </span>
        </Tooltip>
      </div>
    </Paper>
  )
}
