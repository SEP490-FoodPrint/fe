import React, { useMemo } from "react"
import { Chip, Tooltip } from "@mui/material"
import { Check, Lock, Plus } from "lucide-react"
import { sortSchoolMeals } from "src/utils/schoolMeals"
import styles from "./OptionalMealPicker.module.scss"

/** Lý do không bỏ được bữa cuối cùng của thực đơn tuần (tooltip trên chip và toast khi bấm). */
export const MENU_MIN_MEAL_MESSAGE = "Phải có ít nhất 1 bữa trong thực đơn"

export default function OptionalMealPicker({
  schoolMeals = [],
  optionalMealIds = [],
  disabled = false,
  onToggleOptionalMeal,
}) {
  const orderedActiveMeals = useMemo(
    () =>
      sortSchoolMeals(
        (schoolMeals || []).filter((meal) => meal && meal.isActive !== false),
      ),
    [schoolMeals],
  )

  const selectedCount = useMemo(
    () => orderedActiveMeals.filter((meal) => optionalMealIds.includes(meal.id)).length,
    [orderedActiveMeals, optionalMealIds],
  )

  if (!orderedActiveMeals.length) return null

  return (
    <div className={styles.pickerRow}>
      <span className={styles.pickerLabel}>Bữa áp dụng cho tuần</span>
      <div className={styles.chipList} role="group" aria-label="Bữa áp dụng cho tuần">
        {orderedActiveMeals.map((meal) => {
          const label = meal.name || meal.code
          const selected = optionalMealIds.includes(meal.id)
          const isLastSelected = selected && selectedCount <= 1
          const chipDisabled = disabled || isLastSelected
          // Chỉ giải thích khóa bữa cuối khi bộ chọn còn sửa được (tuần chỉ đọc thì cả bộ chọn đã khóa).
          const showLastMealHint = isLastSelected && !disabled

          const chip = (
            <Chip
              key={meal.id || meal.code}
              className={styles.mealChip}
              label={label}
              variant={selected ? "filled" : "outlined"}
              color={selected ? "primary" : "default"}
              icon={
                selected
                  ? isLastSelected
                    ? <Lock size={14} />
                    : <Check size={16} />
                  : <Plus size={16} />
              }
              clickable={!chipDisabled}
              disabled={chipDisabled}
              onClick={() => {
                if (!chipDisabled) onToggleOptionalMeal?.(meal)
              }}
              aria-pressed={selected}
              aria-label={showLastMealHint ? `${label}. ${MENU_MIN_MEAL_MESSAGE}` : undefined}
            />
          )

          if (!showLastMealHint) return chip

          // Chip disabled không nhận sự kiện chuột (pointer-events: none) nên bọc thẻ span để tooltip vẫn hiện.
          return (
            <Tooltip key={meal.id || meal.code} title={MENU_MIN_MEAL_MESSAGE} arrow>
              <span className={styles.lockedChipWrap}>{chip}</span>
            </Tooltip>
          )
        })}
      </div>
    </div>
  )
}
