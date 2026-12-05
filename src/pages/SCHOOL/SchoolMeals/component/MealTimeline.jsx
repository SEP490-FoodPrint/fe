import React from "react"
import { Alert, Paper, Skeleton } from "@mui/material"
import { NO_DATA_TEXT } from "src/constants/ui"
import BatchCard from "./BatchCard"
import SchoolMealCard from "./SchoolMealCard"
import styles from "./MealTimeline.module.scss"

/** Timeline dọc hiển thị các đợt nhập/nhận hàng và bữa ăn theo thứ tự giờ. */
export default function MealTimeline({
  items,
  mealsCount,
  warnings,
  timesLoading,
  onEditMeal,
  onDeleteMeal,
}) {
  const hasMessages = warnings.messages.length > 0

  return (
    <div className={styles.root}>
      {hasMessages && (
        <Alert severity="warning" className={styles.alert}>
          {warnings.messages.map((message, index) => (
            <div key={index}>{message}</div>
          ))}
          <div className={styles.alertFooter}>
            Lần lưu bữa hoặc khung giờ tiếp theo cần sửa hết các lỗi này.
          </div>
        </Alert>
      )}

      <ol className={styles.list} aria-label="Timeline bữa ăn và đợt vận hành">
        {timesLoading && (
          <>
            <li className={`${styles.item} ${styles.itemBatch}`}>
              <span className={`${styles.dot} ${styles.dotSkeleton}`} aria-hidden="true" />
              <Skeleton variant="rounded" className={styles.batchSkeleton} />
            </li>
            <li className={`${styles.item} ${styles.itemBatch}`}>
              <span className={`${styles.dot} ${styles.dotSkeleton}`} aria-hidden="true" />
              <Skeleton variant="rounded" className={styles.batchSkeleton} />
            </li>
          </>
        )}

        {items.map(item => {
          if (item.type === "batch") {
            return (
              <li key={item.key} className={`${styles.item} ${styles.itemBatch}`}>
                <span
                  className={`${styles.dot} ${item.configured ? styles.dotBatch : styles.dotMuted}`}
                  aria-hidden="true"
                />
                <BatchCard
                  batch={item.batch}
                  sr={item.sr}
                  dr={item.dr}
                  configured={item.configured}
                />
              </li>
            )
          }

          const mealWarningsList = warnings.byMealId[item.meal.id] ?? []
          const dotClass = mealWarningsList.length
            ? styles.dotWarning
            : item.meal.isActive
              ? styles.dotMeal
              : styles.dotMuted

          return (
            <li key={item.key} className={styles.item}>
              <span className={`${styles.dot} ${dotClass}`} aria-hidden="true" />
              <SchoolMealCard
                meal={item.meal}
                warnings={mealWarningsList}
                onEdit={onEditMeal}
                onDelete={onDeleteMeal}
              />
            </li>
          )
        })}

        {mealsCount === 0 && (
          <li className={styles.item}>
            <span className={`${styles.dot} ${styles.dotMuted}`} aria-hidden="true" />
            <Paper variant="outlined" className={styles.empty}>
              {NO_DATA_TEXT}
            </Paper>
          </li>
        )}
      </ol>
    </div>
  )
}
