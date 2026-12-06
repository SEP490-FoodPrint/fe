import { formatSmallQuantity } from "src/utils/quantity"
import { dayTintStyle } from "src/utils/dayTint"
import { mealLabel, orderMealCodes } from "src/utils/schoolMeals"
import { mealHasContent } from "src/utils/menuMeals"
import React, { useMemo } from "react"
import { Eye, Utensils, Coffee, AlertTriangle, CalendarCheck } from "lucide-react"
import styles from "./CreateMenuWeeklyLivePreview.module.scss"

export default function CreateMenuWeeklyLivePreview({
  schoolDays = [],
  weeklyMeals = {},
  schoolMeals = [],
  activeMeals = [],
  activeDate = "",
  activeMealType = "",
  onSelectMeal,
}) {
  const displayMealCodes = useMemo(() => {
    const dataCodes = Object.values(weeklyMeals).flatMap((day) => {
      const candidateCodes = [
        ...(day?.mealOrder || []),
        ...Object.keys(day?.meals || {}),
      ]
      return candidateCodes.filter((code) => mealHasContent(day, code))
    })
    return orderMealCodes(
      [...activeMeals.map((m) => m.code), ...dataCodes],
      schoolMeals,
    )
  }, [activeMeals, weeklyMeals, schoolMeals])
  // Tính tiến độ của tuần (bao nhiêu ngày đã đủ bữa)
  const requiredCodes = activeMeals.length
    ? activeMeals.map((m) => m.code)
    : displayMealCodes
  let completedDaysCount = 0
  schoolDays.forEach((sd) => {
    const dayData = weeklyMeals[sd.dateISO] || {}
    if (
      requiredCodes.length > 0 &&
      requiredCodes.every((code) => Array.isArray(dayData[code]) && dayData[code].length > 0)
    ) {
      completedDaysCount += 1
    }
  })

  return (
    <div className={styles.livePreviewContainer}>
      {/* Header Live Preview */}
      <div className={styles.previewHeader}>
        <div className={styles.headerTitleGroup}>
          <div className={styles.previewIconBox}>
            <Eye size={16} />
          </div>
          <div>
            <h3 className={styles.previewTitle}>
              Xem trước thực đơn tuần (Live Preview)
            </h3>
            <p className={styles.previewHint}>
              Click vào ca ăn bất kỳ để chuyển sang soạn thảo ca đó. Món ăn bạn thêm vào sẽ hiển thị ngay tại đây.
            </p>
          </div>
        </div>

        <div className={styles.progressPill}>
          <CalendarCheck size={13} />
          <span>
            Tiến độ tuần: <strong>{completedDaysCount}/{schoolDays.length || 5} ngày</strong> đủ bữa
          </span>
        </div>
      </div>

      {/* Lưới 5 ngày từ Thứ Hai đến Thứ Sáu */}
      <div className={styles.weekGrid}>
        {schoolDays.map((sd) => {
          const dayData = weeklyMeals[sd.dateISO] || {}

          return (
            <div key={sd.dateISO} className={styles.dayColumn} style={dayTintStyle(sd.dateISO, { holiday: sd.isHoliday })}>
              {/* Header ngày */}
              <div className={styles.dayHeader}>
                <span className={styles.dayLabel}>{sd.dayLabel}</span>
                <span className={styles.dayDate}>{sd.dateVN?.slice(0, 5)}</span>
              </div>

              {displayMealCodes.map((mealCode, mealIdx) => {
                const mealDishes = dayData[mealCode] || []
                const isMealActive =
                  (activeDate === sd.dateISO || activeDate === sd.dateVN) &&
                  activeMealType === mealCode
                const isPrimaryTone = mealIdx % 2 === 0
                const MealIcon = isPrimaryTone ? Utensils : Coffee
                const label = mealLabel(mealCode, schoolMeals, dayData.mealNames?.[mealCode])

                return (
                  <div
                    key={mealCode}
                    className={`${styles.mealBlock} ${
                      isMealActive ? styles.mealBlockActive : ""
                    }`}
                    onClick={() => onSelectMeal && onSelectMeal(sd.dateISO, mealCode)}
                    title={`Bấm để chọn và soạn thảo ${label} ngày này`}
                  >
                    <div className={`${styles.mealBanner} ${isPrimaryTone ? styles.mealBannerLunch : styles.mealBannerAfternoon}`}>
                      <div className={styles.bannerTitle}>
                        <MealIcon size={12} />
                        <span>{label}</span>
                      </div>
                      {isMealActive && (
                        <span className={styles.editingBadge}>Đang soạn</span>
                      )}
                    </div>

                    <div className={styles.dishesList}>
                      {mealDishes.length === 0 ? (
                        <div className={styles.emptyMealNotice}>
                          <span>Chưa có món</span>
                          <span>(Click để thêm)</span>
                        </div>
                      ) : (
                        mealDishes.map((dish, idx) => {
                          const dishKey = dish.dishId || dish.id
                          const sub =
                            dish.substituteDish ||
                            dayData.substitutesByMeal?.[mealCode]?.[dishKey] ||
                            (dayData.substituteDish?.substituteForDishId === dishKey
                              ? dayData.substituteDish
                              : null)

                          return (
                            <div key={dishKey || idx} className={styles.dishItem}>
                              <div className={styles.dishNameCol}>
                                <span className={styles.dishNameText} title={dish.name}>
                                  {dish.name}
                                </span>
                                {sub && (
                                  <span className={styles.substituteDishNote}>
                                    ({sub.name})
                                  </span>
                                )}
                              </div>
                              <span className={styles.dishQtyText}>
                                {formatSmallQuantity(dish.portionQty, dish.unit || "g")}
                              </span>
                            </div>
                          )
                        })
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}

