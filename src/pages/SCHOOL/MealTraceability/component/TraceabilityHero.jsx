import React from "react";
import PropTypes from "prop-types";
import { Sun, Sunset, CalendarDays, Layers } from "lucide-react";
import { mealLabel, mealTone } from "src/utils/schoolMeals";
import styles from "./TraceabilityHero.module.scss";

const formatMealDate = (d) => {
  const [y, m, day] = String(d || "").slice(0, 10).split("-");
  return day ? `${day}/${m}/${y}` : d || "—";
};

const weekdayOf = (d) => {
  const [y, m, day] = String(d || "").slice(0, 10).split("-").map(Number);
  if (!day) return "";
  const names = [
    "Chủ nhật",
    "Thứ Hai",
    "Thứ Ba",
    "Thứ Tư",
    "Thứ Năm",
    "Thứ Sáu",
    "Thứ Bảy",
  ];
  return names[new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
};

/**
 * Giới thiệu gọn: trường, tên món nổi bật và ngữ cảnh khối · ngày · bữa.
 * `showMeta = false` ẩn hàng tag khối/ngày/bữa (màn BGH đã có thanh lọc hiển thị các thông tin này).
 */
export default function TraceabilityHero({
  data,
  activeDish,
  schoolMeals = [],
  showMeta = true,
}) {
  if (!data) return null;
  const school = data.school || {};
  const grade = data.grade || {};
  const meal = data.meal || {};
  const isAfternoon = mealTone(meal.mealType, schoolMeals) === "secondary";
  const MealIcon = isAfternoon ? Sunset : Sun;
  const gradeName = grade.name || "Khối";
  const weekday = weekdayOf(meal.mealDate);
  const formattedDate = formatMealDate(meal.mealDate);
  const dateDisplay = weekday ? `${weekday}, ${formattedDate}` : formattedDate;
  const dishName = activeDish?.dishName || "Truy xuất nguồn gốc bữa ăn";

  return (
    <section className={styles.heroCard}>
      <div className={styles.topAccentBar} />

      <div className={styles.heroBody}>
        <div className={styles.schoolLine}>
          <span className={styles.schoolName}>{school.name || "—"}</span>
          {school.code && (
            <span className={styles.schoolCode}>{school.code}</span>
          )}
        </div>

        <h1 className={styles.dishTitle}>{dishName}</h1>

        {showMeta && (
          <div className={styles.metaRow}>
            <span className={styles.metaChipPrimary}>
              <Layers size={14} aria-hidden="true" />
              <span>{gradeName}</span>
            </span>

            <span className={styles.metaChip}>
              <CalendarDays size={14} aria-hidden="true" />
              <span>{dateDisplay}</span>
            </span>

            <span className={styles.metaChip}>
              <MealIcon size={14} className={styles.mealIcon} aria-hidden="true" />
              <span>{mealLabel(meal.mealType, schoolMeals, meal.mealName)}</span>
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

TraceabilityHero.propTypes = {
  data: PropTypes.object,
  activeDish: PropTypes.shape({
    dishName: PropTypes.string,
  }),
  schoolMeals: PropTypes.array,
  showMeta: PropTypes.bool,
};
