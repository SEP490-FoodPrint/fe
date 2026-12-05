import React from "react"
import { Button, Chip, Paper, Tooltip } from "@mui/material"
import { AlertTriangle, UtensilsCrossed } from "lucide-react"
import { NO_DATA_TEXT } from "src/constants/ui"
import { formatServingWindow, mealRequirementLabel, mealUsageLabel } from "./schoolMealRules"
import styles from "./SchoolMealCard.module.scss"

const inUseText = "Bữa đang được thực đơn sử dụng"
const defaultText = "Bữa mặc định không xóa được"

/** Thẻ hiển thị một bữa ăn trên timeline dọc. */
export default function SchoolMealCard({ meal, warnings = [], onEdit, onDelete }) {
  const editBlock = meal.inUse ? inUseText : ""
  const deleteBlock = [editBlock, meal.isDefault ? defaultText : ""].filter(Boolean).join(". ")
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
          <Chip
            size="small"
            label={mealRequirementLabel(meal.isRequired)}
            className={meal.isRequired ? styles.requiredChip : styles.optionalChip}
          />
          {!meal.isActive && <Chip size="small" label="Đang ẩn" className={styles.hiddenChip} />}
          <span className={`${styles.usageBadge} ${meal.inUse ? styles.usageActive : styles.usageIdle}`}>
            {mealUsageLabel(meal.inUse)}
          </span>
        </div>

        <div className={styles.meta}>
          <span className={styles.metaItem}>
            <span className={styles.metaLabel}>Khung phát:</span>{" "}
            <strong className={styles.metaValue}>{formatServingWindow(meal)}</strong>
          </span>
          <span className={styles.metaDivider} aria-hidden="true">·</span>
          <span className={styles.metaItem}>
            <span className={styles.metaLabel}>Hạn nấu:</span>{" "}
            <strong className={meal.cookCutoff ? styles.metaValue : styles.metaMuted}>
              {meal.cookCutoff ?? NO_DATA_TEXT}
            </strong>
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
