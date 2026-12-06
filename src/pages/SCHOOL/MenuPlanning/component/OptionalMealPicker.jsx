import React, { useMemo } from "react"
import { Chip } from "@mui/material"
import { Check, Lock, Plus } from "lucide-react"
import { sortSchoolMeals } from "src/utils/schoolMeals"
import { isOptionalMeal, optionalSchoolMeals } from "src/utils/menuMeals"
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

  const hasOptionalMeals = useMemo(
    () => optionalSchoolMeals(schoolMeals).length > 0,
    [schoolMeals],
  )

  if (!orderedActiveMeals.length) return null

  return (
    <div className={styles.pickerRow}>
      <span className={styles.pickerLabel}>Bữa áp dụng cho tuần</span>
      <div className={styles.chipList} role="group" aria-label="Bữa áp dụng cho tuần">
        {orderedActiveMeals.map((meal) => {
          const optional = isOptionalMeal(meal)
          const label = meal.name || meal.code

          if (!optional) {
            return (
              <Chip
                key={meal.id || meal.code}
                className={styles.mealChip}
                variant="filled"
                color="default"
                icon={<Lock size={14} />}
                label={label}
                title="Bữa bắt buộc"
                aria-label={`${label} (Bữa bắt buộc)`}
              />
            )
          }

          if (!hasOptionalMeals) return null

          const selected = optionalMealIds.includes(meal.id)
          return (
            <Chip
              key={meal.id || meal.code}
              className={styles.mealChip}
              label={label}
              variant={selected ? "filled" : "outlined"}
              color={selected ? "primary" : "default"}
              icon={selected ? <Check size={16} /> : <Plus size={16} />}
              clickable={!disabled}
              disabled={disabled}
              onClick={() => {
                if (!disabled) onToggleOptionalMeal?.(meal)
              }}
              aria-pressed={selected}
            />
          )
        })}
      </div>
    </div>
  )
}
