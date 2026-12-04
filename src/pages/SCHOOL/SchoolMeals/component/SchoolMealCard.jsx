import React from "react"
import { Button, Chip, Paper, Tooltip } from "@mui/material"
import { NO_DATA_TEXT } from "src/constants/ui"
import { formatServingWindow, mealUsageLabel } from "./schoolMealRules"
import styles from "./SchoolMealCard.module.scss"

const inUseText = "Bữa đang được thực đơn sử dụng"
const defaultText = "Bữa mặc định không xóa được"

export default function SchoolMealCard({ meal, onEdit, onDelete }) {
  const editBlock = meal.inUse ? inUseText : ""
  const deleteBlock = [editBlock, meal.isDefault ? defaultText : ""].filter(Boolean).join(". ")

  return (
    <Paper component="li" variant="outlined" className={styles.card}>
      <div className={styles.info}>
        <span className={styles.order} aria-label={`Thứ tự ${meal.sortOrder}`}>{meal.sortOrder}</span>
        <h2>{meal.name}</h2>
        <div className={styles.chips}>
          {meal.isDefault && <Chip size="small" label="Mặc định" />}
          <Chip size="small" color={meal.inUse ? "success" : "default"} label={mealUsageLabel(meal.inUse)} />
          {!meal.isActive && <Chip size="small" variant="outlined" label="Đang ẩn" />}
        </div>
      </div>
      <dl className={styles.times}>
        <div>
          <dt>Khung phát</dt>
          <dd>{formatServingWindow(meal)}</dd>
        </div>
        <div>
          <dt>Hạn nấu xong</dt>
          <dd>{meal.cookCutoff ?? NO_DATA_TEXT}</dd>
        </div>
      </dl>
      <div className={styles.actions}>
        <Tooltip title={editBlock} describeChild>
          <span tabIndex={editBlock ? 0 : undefined}>
            <Button variant="outlined" disabled={Boolean(editBlock)} onClick={() => onEdit(meal)}>Sửa</Button>
          </span>
        </Tooltip>
        <Tooltip title={deleteBlock} describeChild>
          <span tabIndex={deleteBlock ? 0 : undefined}>
            <Button color="error" disabled={Boolean(deleteBlock)} onClick={() => onDelete(meal)}>Xóa</Button>
          </span>
        </Tooltip>
      </div>
    </Paper>
  )
}
