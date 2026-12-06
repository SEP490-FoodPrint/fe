import React from "react"
import { Utensils, Coffee, CalendarOff, CheckCircle2, AlertCircle } from "lucide-react"
import KitchenMenuDishCard from "./KitchenMenuDishCard"
// Dùng chung giao diện thẻ ngày với màn Danh sách thực đơn của nhân viên dinh dưỡng
import nv from "src/pages/SCHOOL/MenuPlanning/component/MenuListWeeklyVerticalView.module.scss"
import { dayTintStyle } from "src/utils/dayTint"
import { mealTone } from "src/utils/schoolMeals"

export default function KitchenMenuDayCard({
  dayData,
  isToday = false,
  mealTypeFilter = "ALL",
  mealOptions = [],
}) {
  const isHoliday = Boolean(dayData?.isHoliday)
  const holidayReason = dayData?.holidayReason || "Ngày nghỉ toàn trường"
  const visibleMeals = mealOptions.filter(
    (option) => mealTypeFilter === "ALL" || mealTypeFilter === option.code,
  )

  const hasAnyMealDishes = mealOptions.some(
    (option) => (dayData?.meals?.[option.code]?.dishes || []).length > 0,
  )
  const missingMeals = mealOptions.filter(
    (option) => !(dayData?.meals?.[option.code]?.dishes || []).length,
  )
  const mealProgress = isHoliday
    ? null
    : !hasAnyMealDishes
      ? null // chưa có món thì không hiện nhãn
      : missingMeals.length > 0
        ? {
            label:
              missingMeals.length === 1
                ? `Thiếu ${missingMeals[0].label.toLowerCase()}`
                : `Thiếu ${missingMeals.length} bữa`,
            className: nv.badgePartial,
            Icon: AlertCircle,
          }
        : { label: "Đủ bữa", className: nv.badgeCompleted, Icon: CheckCircle2 }

  return (
    <div
      className={`${nv.dayCard} ${isToday ? nv.todayDayCard : ""} ${isHoliday ? nv.holidayDayCard : ""}`}
      style={dayTintStyle(dayData?.dateISO ?? dayData?.dayOfWeek, { holiday: isHoliday })}
    >
      {/* HÀNG 1: Header ngày */}
      <div className={nv.dayHeader}>
        <div className={nv.dayTitleRow}>
          <div className={nv.dayTitleLeft}>
            <span className={nv.dayLabel}>{dayData?.dayLabel}</span>
          </div>
          {mealProgress && (
            <span className={`${nv.dayProgressBadge} ${mealProgress.className}`}>
              <mealProgress.Icon size={12} />
              <span>{mealProgress.label}</span>
            </span>
          )}
        </div>
        <div className={nv.dayDateRow}>
          <span className={nv.dayDateText}>{dayData?.dateVN}</span>
        </div>
      </div>

      {isHoliday ? (
        <div className={nv.holidayCardBody}>
          <div className={nv.holidayIconWrap}>
            <CalendarOff size={24} className={nv.holidayIcon} />
          </div>
          <div className={nv.holidayReasonBox} title={holidayReason}>
            <span className={nv.holidayReasonText}>{holidayReason}</span>
          </div>
          <span className={nv.holidaySubText}>Không phục vụ ăn bán trú</span>
        </div>
      ) : (
        <div className={nv.dayMealsBody}>
          {visibleMeals.map((option) => {
            const tone = mealTone(option.code, mealOptions)
            const isSecondary = tone === "secondary"
            const dishes = dayData?.meals?.[option.code]?.dishes || []
            const emptyBoxClass = isSecondary
              ? nv.emptySingleMealBoxSm
              : nv.emptySingleMealBox
            return (
              <div key={option.code} className={nv.mealBlock}>
                <div className={isSecondary ? nv.afternoonBanner : nv.lunchBanner}>
                  <div className={nv.bannerLeft}>
                    {isSecondary ? (
                      <Coffee size={13} className={nv.afternoonIcon} />
                    ) : (
                      <Utensils size={13} className={nv.lunchIcon} />
                    )}
                    <span className={isSecondary ? nv.afternoonTitle : nv.lunchTitle}>
                      {option.label.toUpperCase()}
                    </span>
                  </div>
                </div>
                {dishes.length > 0 ? (
                  <div
                    className={
                      isSecondary ? nv.dishesListAfternoon : nv.dishesListLunch
                    }
                  >
                    {dishes.map((dish) => (
                      <KitchenMenuDishCard
                        key={dish.id || dish.name}
                        dish={dish}
                        tone={tone}
                      />
                    ))}
                  </div>
                ) : (
                  <div className={emptyBoxClass}>
                    <span className={nv.emptyMealText}>
                      Chưa có thực đơn {option.label.toLowerCase()}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
