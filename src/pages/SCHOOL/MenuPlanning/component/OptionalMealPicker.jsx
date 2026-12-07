import React, { useMemo } from "react"
import { Chip } from "@mui/material"
import { Check, Lock, Plus } from "lucide-react"
import { sortSchoolMeals } from "src/utils/schoolMeals"
import styles from "./OptionalMealPicker.module.scss"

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

          return (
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
              title={isLastSelected ? "Thực đơn cần ít nhất một bữa" : undefined}
              clickable={!chipDisabled}
              disabled={chipDisabled}
              onClick={() => {
                if (!chipDisabled) onToggleOptionalMeal?.(meal)
              }}
              aria-pressed={selected}
            />
          )
        })}
      </div>
    </div>
  )
}
