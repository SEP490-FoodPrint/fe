import React, { useId } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Coffee, Utensils } from "lucide-react";
import { NO_DATA_TEXT } from "src/constants/ui";
import { getWeeklyDayMeals } from "src/utils/publicMeal";
import styles from "./WeeklyDayCard.module.scss";
// Dùng chung giao diện thẻ ngày với màn Danh sách thực đơn của nhân viên dinh dưỡng
import nv from "src/pages/SCHOOL/MenuPlanning/component/MenuListWeeklyVerticalView.module.scss";

function WeeklyDayCard({ day, schoolCode, activeGroupId }) {
  const uid = useId().replace(/:/g, "");
  if (!day) return null;

  const waveGradId = `day-wave-${uid}`;
  const swooshGradId = `day-swoosh-${uid}`;

  const dayOfWeek = day.dayOfWeek || NO_DATA_TEXT;
  const date = day.date || "";
  const isToday = Boolean(day.isToday);
  const isPaused = Boolean(day.isPaused || day.isHoliday);
  const statusLabel = isPaused
    ? "Nghỉ"
    : day.statusLabel || (isToday ? "Hôm nay" : "Sắp diễn ra");

  // Món theo bữa theo thứ tự BE trả (`day.meals`), fallback dữ liệu 2 bữa cũ nếu thiếu `meals`
  const mealSections = getWeeklyDayMeals(day);

  // Truyền ngày và slug khối qua URL để MealDetail mở đúng thực đơn từ thẻ tuần.
  const queryParams = new URLSearchParams();
  if (day.dateIso) queryParams.set("date", day.dateIso);
  if (activeGroupId) queryParams.set("block", activeGroupId);
  const queryString = queryParams.toString();

  const detailTarget = schoolCode
    ? `/school/${schoolCode}/daily-menu${queryString ? `?${queryString}` : ""}`
    : "#thuc-don-tuan";

  const renderDishes = (dishes, isLunch) => (
    <div className={isLunch ? nv.dishesListLunch : nv.dishesListAfternoon}>
      {dishes.map((dish, index) => (
        <div key={dish.id || index} className={`${isLunch ? nv.lunchDishRow : nv.afternoonDishRow} ${styles.staticRow}`}>
          <div className={nv.dishCol}>
            <div className={nv.dishLeftWrap}>
              <span className={isLunch ? nv.dishDotLunch : nv.dishDotAfternoon} />
              <span className={nv.dishName}>{dish.name}</span>
            </div>
            {dish.substitutes.map((sub) => (
              <div key={sub.id} className={nv.substituteDishNote}>({sub.name})</div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <Link
      to={detailTarget}
      className={`${styles.card} ${isToday ? styles.todayCard : ""}`}
      aria-label={`Xem chi tiết suất ăn ${dayOfWeek} ${date}`}
    >
      {/* Header ngày có họa tiết sóng mềm & nhánh lá giống mẫu */}
      <div className={`${nv.dayHeader} ${styles.dayHeaderDecorated}`}>
        <svg
          className={styles.dayHeaderArt}
          viewBox="0 0 240 68"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={waveGradId} x1="25%" y1="100%" x2="100%" y2="10%">
              <stop offset="0%" stopColor="#bce5c7" stopOpacity="0.16" />
              <stop offset="55%" stopColor="#b5e2c1" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#ccecd4" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id={swooshGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7bc98d" stopOpacity="0.12" />
              <stop offset="50%" stopColor="#7bc98d" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#7bc98d" stopOpacity="0.08" />
            </linearGradient>
          </defs>
          {/* Nét uốn cong mảnh bên trái dưới ngày */}
          <path
            d="M10 61.5C32 57.5 62 57.5 84 61.5C62 59.4 32 59.4 10 61.5Z"
            fill={`url(#${swooshGradId})`}
          />
          {/* Sóng cong mềm phía dưới-phải */}
          <path
            d="M96 68C128 63 144 48 170 48C194 48 214 34 240 16V68H96Z"
            fill={`url(#${waveGradId})`}
          />
          {/* Nhánh lá 3 lá mọc lên từ sóng */}
          <g transform="translate(186 27)">
            <path
              d="M9 28C9 21 9.5 16 10.5 11"
              stroke="#9cd7a8"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path d="M10.5 12C9 6.5 12.5 1.5 17 1C18 6.5 14.8 11 10.5 12Z" fill="#9cd7a8" />
            <path d="M9.5 17C4.5 16.5 0.5 12.5 0.5 8.5C5 8.5 8.8 12.2 9.5 17Z" fill="#a7dcaf" />
            <path d="M10.5 19.5C13.8 16.5 18 16 20.5 17.8C18.5 21 14 21.5 10.5 19.5Z" fill="#a7dcaf" />
          </g>
        </svg>

        <div className={`${nv.dayTitleRow} ${styles.dayHeaderContent}`}>
          <div className={nv.dayTitleLeft}>
            <span className={nv.dayLabel}>{dayOfWeek}</span>
          </div>
          <span
            className={`${styles.statusBadge} ${
              isToday
                ? styles.todayBadge
                : day.status === "SERVED"
                ? styles.servedBadge
                : styles.upcomingBadge
            }`}
          >
            {statusLabel}
          </span>
        </div>
        <div className={`${nv.dayDateRow} ${styles.dayHeaderContent}`}>
          <span className={nv.dayDateText}>{date}</span>
        </div>
      </div>

      <div className={styles.body}>
        {isPaused ? (
          <div className={nv.emptySingleMealBox}>
            <span className={nv.emptyMealText}>
              Nghỉ bán trú{day.pauseReason ? `: ${day.pauseReason}` : ""}
            </span>
          </div>
        ) : (
          mealSections.map((meal, mealIndex) => {
            const isLunch = mealIndex % 2 === 0;
            const Icon = isLunch ? Utensils : Coffee;
            return (
              <div key={meal.mealType} className={nv.mealBlock}>
                <div className={isLunch ? nv.lunchBanner : nv.afternoonBanner}>
                  <div className={nv.bannerLeft}>
                    <Icon size={13} className={isLunch ? nv.lunchIcon : nv.afternoonIcon} />
                    <span className={isLunch ? nv.lunchTitle : nv.afternoonTitle}>
                      {meal.label}
                    </span>
                  </div>
                </div>
                {meal.dishes.length > 0 ? (
                  renderDishes(meal.dishes, isLunch)
                ) : (
                  <div className={isLunch ? nv.emptySingleMealBox : nv.emptySingleMealBoxSm}>
                    <span className={nv.emptyMealText}>Chưa có món ăn</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </Link>
  );
}

WeeklyDayCard.propTypes = {
  day: PropTypes.shape({
    dayOfWeek: PropTypes.string,
    date: PropTypes.string,
    dateIso: PropTypes.string,
    isToday: PropTypes.bool,
    isPaused: PropTypes.bool,
    isHoliday: PropTypes.bool,
    pauseReason: PropTypes.string,
    status: PropTypes.string,
    statusLabel: PropTypes.string,
    lunchDishes: PropTypes.array,
    snackSummary: PropTypes.string,
    dishes: PropTypes.array,
    meals: PropTypes.array,
  }),
  schoolCode: PropTypes.string,
  activeGroupId: PropTypes.string,
};

WeeklyDayCard.defaultProps = {
  day: null,
  schoolCode: "",
  activeGroupId: "",
};

export default WeeklyDayCard;
