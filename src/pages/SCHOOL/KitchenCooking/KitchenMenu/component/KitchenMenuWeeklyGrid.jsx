import React, { useState, useEffect } from "react"
import KitchenMenuDayCard from "./KitchenMenuDayCard"
import styles from "./KitchenMenuWeeklyGrid.module.scss"
import nv from "src/pages/SCHOOL/MenuPlanning/component/MenuListWeeklyVerticalView.module.scss"

export default function KitchenMenuWeeklyGrid({
  schoolDays = [],
  mealTypeFilter = "ALL",
  mealOptions = [],
  todayISO = "",
}) {
  // Mobile active day tab: 'ALL' or dayOfWeek (1..5)
  const todayDay = schoolDays.find((d) => d.dateISO === todayISO)
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState(
    todayDay ? todayDay.dayOfWeek : 1
  )

  useEffect(() => {
    if (todayDay) {
      setSelectedDayOfWeek(todayDay.dayOfWeek)
    }
  }, [todayDay])

  return (
    <div className={styles.gridContainer}>
      {/* 1. Dải chuyển ngày Mobile-first (chỉ hiện trên màn hình điện thoại) */}
      <div className={styles.mobileDayBar}>
        <div className={styles.mobileDayList}>
          {schoolDays.map((day) => {
            const isToday = day.dateISO === todayISO
            const isSelected = selectedDayOfWeek === day.dayOfWeek
            const isHoliday = Boolean(day.isHoliday)
            return (
              <button
                key={day.dayOfWeek}
                type="button"
                className={`${styles.mobileDayPill} ${
                  isSelected ? styles.mobileDayPillActive : ""
                } ${isToday ? styles.mobileDayPillToday : ""} ${
                  isHoliday ? styles.mobileDayPillHoliday : ""
                }`}
                onClick={() => setSelectedDayOfWeek(day.dayOfWeek)}
                aria-label={`${day.dayLabel} ${day.dateVN}`}
              >
                <span className={styles.pillIndex}>
                  {day.dayLabel?.slice(0, 7) || day.dayIndexLabel}
                  {isHoliday ? " (Nghỉ)" : ""}
                </span>
                <span className={styles.pillDate}>{day.dateVN?.slice(0, 5)}</span>
                {isToday && <span className={styles.pillDot} />}
              </button>
            )
          })}

          <button
            type="button"
            className={`${styles.mobileDayPill} ${
              selectedDayOfWeek === "ALL" ? styles.mobileDayPillActive : ""
            }`}
            onClick={() => setSelectedDayOfWeek("ALL")}
            aria-label="Xem cả tuần"
          >
            <span className={styles.pillIndex}>Cả tuần</span>
            <span className={styles.pillDate}>5 ngày</span>
          </button>
        </div>
      </div>

      {/* 2. Lưới 5 cột phẳng theo 5 ngày trong tuần (Thứ Hai -> Thứ Sáu) */}
      <div className={styles.daysGridWrapper}>
        {/* Dùng chung lưới của màn Dinh dưỡng: các hàng (đầu ngày, bữa trưa, bữa xế) thẳng hàng giữa 5 ngày */}
        <div
          className={nv.weeklyGrid}
          style={{
            "--menu-grid-rows":
              mealTypeFilter === "ALL" ? mealOptions.length + 1 : 2,
          }}
        >
          {schoolDays.map((day) => {
            const isToday = day.dateISO === todayISO
            // Trên mobile, nếu chọn một ngày cụ thể thì ẩn các ngày còn lại
            const isHiddenOnMobile =
              selectedDayOfWeek !== "ALL" && selectedDayOfWeek !== day.dayOfWeek

            return (
              <div
                key={day.dayOfWeek}
                className={`${nv.dayColItem} ${
                  isHiddenOnMobile ? styles.mobileHidden : ""
                }`}
              >
                <KitchenMenuDayCard
                  dayData={day}
                  isToday={isToday}
                  mealTypeFilter={mealTypeFilter}
                  mealOptions={mealOptions}
                />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
