import React from "react"
import { dayTint } from "src/utils/dayTint"
import PropTypes from "prop-types"
import { Tooltip } from "@mui/material"
import { Cookie, Users, Utensils } from "lucide-react"
import { buildApprovalMealRows } from "../menuApprovalMeals"
import { mealTone } from "src/utils/schoolMeals"
import styles from "./MenuSchedule.module.scss"

function DishCell({ dishes }) {
  if (!dishes.length) return <span className={styles.missing}>Chưa có món</span>

  return (
    <ul className={styles.dishList}>
      {dishes.map((dish, index) => {
        const detail = [dish.description, dish.supplier && `NCC: ${dish.supplier}`]
          .filter(Boolean)
          .join(" · ")
        // Món thay thế cho học sinh dị ứng: hiện dưới món bị thay, trong ngoặc, chữ nghiêng đen
        const substitutes = dish.substituteDishes?.length
          ? dish.substituteDishes
          : dish.substituteDish || dish.substitute
            ? [dish.substituteDish || dish.substitute]
            : []
        return (
          <li key={`${dish.name}-${index}`} className={styles.dishListItem}>
            {detail ? (
              <Tooltip title={detail} placement="top" arrow>
                <span className={styles.dishName}>{dish.name}</span>
              </Tooltip>
            ) : (
              <span className={styles.dishName}>{dish.name}</span>
            )}
            {substitutes.map((sub, subIndex) => (
              <span key={`${sub.name || sub}-${subIndex}`} className={styles.substituteDishNote}>
                (Món cho các em bị dị ứng: {sub.name || sub})
              </span>
            ))}
            {/* Món chỉ dành cho nhóm suất riêng (dị ứng), không phải món của suất thường */}
            {dish.specialPortionGroups?.length > 0 && (
              <span className={styles.specialDishNote}>
                {dish.specialPortionGroups.join(", ")}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// Bảng cả tuần của một thực đơn: cột là ngày, hàng là bữa ăn
function MenuSchedule({ days, schoolMeals = [], label }) {
  if (!days.length) return <p className={styles.missing}>Thực đơn chưa có ngày ăn.</p>
  const mealRows = buildApprovalMealRows(days, schoolMeals)

  return (
    <div className={styles.scroller}>
      <table className={styles.grid} aria-label={label}>
        <thead>
          <tr>
            <th scope="col" className={styles.corner} aria-label="Bữa ăn" />
            {days.map(day => (
              <th scope="col" key={day.id} className={styles.dayHead} style={{ backgroundColor: dayTint(day.date) || undefined }}>
                <span className={styles.dayName}>{day.shortLabel}</span>
                <span className={styles.dayDate}>{day.date}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {mealRows.map(({ mealType, label: mealRowLabel, dishesByDay }, index) => {
            const Icon = (schoolMeals.length
              ? mealTone(mealType, schoolMeals) === "secondary"
              : index % 2 === 1)
              ? Cookie
              : Utensils
            return (
              <tr key={mealType}>
                <th scope="row" className={styles.mealHead}>
                  <Icon size={16} /> {mealRowLabel}
                </th>
                {days.map((day, dayIndex) => {
                  const dishes = dishesByDay[dayIndex] || []
                  return (
                    <td
                      key={day.id}
                      className={dishes.length ? undefined : styles.emptyCell}
                      style={{ backgroundColor: dayTint(day.date) || undefined }}
                    >
                      <DishCell dishes={dishes} />
                    </td>
                  )
                })}
              </tr>
            )
          })}
          <tr className={styles.portionRow}>
            <th scope="row" className={styles.mealHead}>
              <Users size={16} /> Số suất
            </th>
            {days.map(day => (
              <td key={day.id} style={{ backgroundColor: dayTint(day.date) || undefined }}>{(Number(day.portions) || 0).toLocaleString("vi-VN")}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

DishCell.propTypes = { dishes: PropTypes.array.isRequired }
MenuSchedule.propTypes = {
  days: PropTypes.array.isRequired,
  schoolMeals: PropTypes.array,
  label: PropTypes.string,
}

export default MenuSchedule
