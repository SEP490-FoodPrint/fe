import React from "react"
import { Button, TableCell, TableRow, Tooltip } from "@mui/material"
import { NO_DATA_TEXT } from "src/constants/ui"
import { listToolbarStyles as lt } from "src/components/ListToolbar"
import { formatServingWindow, mealUsageLabel } from "./schoolMealRules"
import styles from "./SchoolMealCard.module.scss"

const inUseText = "Bữa đang được thực đơn sử dụng"
const defaultText = "Bữa mặc định không xóa được"

/** Một dòng bữa ăn trong bảng. */
export default function SchoolMealCard({ meal, onEdit, onDelete }) {
  const editBlock = meal.inUse ? inUseText : ""
  const deleteBlock = [editBlock, meal.isDefault ? defaultText : ""].filter(Boolean).join(". ")
  const tags = [meal.isDefault && "Mặc định", !meal.isActive && "Đang ẩn"].filter(Boolean)

  return (
    <TableRow hover className={meal.isActive ? "" : styles.hiddenRow}>
      <TableCell className={`${lt.num} ${lt.muted}`}>{meal.sortOrder}</TableCell>
      <TableCell>
        <span className={lt.strong}>{meal.name}</span>
        {tags.length > 0 && <span className={styles.tags}>{tags.join(" · ")}</span>}
      </TableCell>
      <TableCell className={lt.num}>{formatServingWindow(meal)}</TableCell>
      <TableCell className={meal.cookCutoff ? lt.num : lt.muted}>{meal.cookCutoff ?? NO_DATA_TEXT}</TableCell>
      <TableCell>
        <span className={`${lt.status} ${meal.inUse ? lt.statusOk : ""}`}>{mealUsageLabel(meal.inUse)}</span>
      </TableCell>
      <TableCell align="right">
        <div className={styles.actions}>
          <Tooltip title={editBlock} describeChild>
            <span tabIndex={editBlock ? 0 : undefined}>
              <Button size="small" disabled={Boolean(editBlock)} onClick={() => onEdit(meal)}>Sửa</Button>
            </span>
          </Tooltip>
          <Tooltip title={deleteBlock} describeChild>
            <span tabIndex={deleteBlock ? 0 : undefined}>
              <Button size="small" color="error" disabled={Boolean(deleteBlock)} onClick={() => onDelete(meal)}>Xóa</Button>
            </span>
          </Tooltip>
        </div>
      </TableCell>
    </TableRow>
  )
}
