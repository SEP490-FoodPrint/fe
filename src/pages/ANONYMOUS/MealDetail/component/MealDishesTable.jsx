import React from "react";
import PropTypes from "prop-types";
import { ChevronRight } from "lucide-react";
import { mealLabel } from "src/utils/schoolMeals";
import styles from "./MealDishesTable.module.scss";

const cleanPortion = (value) =>
  value ? String(value).replace(/\s*\/\s*suất$/i, "") : "-";

function MealPanel({
  title,
  dishes,
  mealType,
  variant,
  emptyText,
  onOpenDishModal,
}) {
  const swooshGradId = `meal-swoosh-${variant}`;
  const waveGradId = `meal-wave-${variant}`;
  const isLunch = variant === "lunch";
  const swooshColor = isLunch ? "#7cc991" : "#eab156";
  const waveColor = isLunch ? "#bfe3c8" : "#f4d8a4";

  return (
    <section className={`${styles.mealPanel} ${styles[`panel_${variant}`]}`}>
      <header className={styles.panelHeader}>
        {/* Họa tiết sóng mềm & nhánh lá mờ bên phải theo mẫu */}
        <svg
          className={styles.headerDecor}
          viewBox="0 0 280 68"
          fill="none"
          preserveAspectRatio="xMaxYMid slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={waveGradId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={waveColor} stopOpacity="0.12" />
              <stop offset="55%" stopColor={waveColor} stopOpacity="0.38" />
              <stop offset="100%" stopColor={waveColor} stopOpacity="0.52" />
            </linearGradient>
          </defs>
          {/* Sóng cong từ giữa-dưới lượn lên góc phải */}
          <path
            d="M42 68C76 62 96 42 134 42C168 42 184 20 218 0H280V68H42Z"
            fill={`url(#${waveGradId})`}
          />
          {/* Nhánh lá mảnh trang trí */}
          <g opacity="0.48" fill={waveColor}>
            <path d="M161 48C161 36 162 28 164 20" stroke={waveColor} strokeWidth="1.6" strokeLinecap="round" fill="none" />
            {/* Lá đỉnh */}
            <path d="M164 21C162 12 167 4 174 3C176 11 171 19 164 21Z" />
            {/* Lá trái */}
            <path d="M162 29C154 27 148 21 148 15C155 15 161 21 162 29Z" />
            {/* Lá phải nhỏ */}
            <path d="M163 32C168 27 175 26 179 29C176 34 169 35 163 32Z" />
          </g>
        </svg>

        <div className={styles.panelTitleWrap}>
          <h4 className={styles.panelTitle}>{title}</h4>
          <svg
            className={styles.titleSwoosh}
            viewBox="0 0 112 10"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={swooshGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={swooshColor} stopOpacity="0.15" />
                <stop offset="50%" stopColor={swooshColor} stopOpacity="0.88" />
                <stop offset="100%" stopColor={swooshColor} stopOpacity="0.12" />
              </linearGradient>
            </defs>
            <path
              d="M2 7.8C32 1.2 78 1.2 110 7.2C78 3.6 32 3.8 2 7.8Z"
              fill={`url(#${swooshGradId})`}
            />
          </svg>
        </div>

        <span className={styles.countPill}>{dishes.length} món</span>
      </header>

      {dishes.length === 0 ? (
        <div className={styles.emptyMealBox}>{emptyText}</div>
      ) : (
        <ul className={styles.dishList}>
          {dishes.map((dish, index) => {
            const alt = dish.alternativeDish;
            const altPortion = alt?.portion ? cleanPortion(alt.portion) : "";

            return (
              <li key={dish.id || `${mealType}-${index}`} className={styles.dishRow}>
                <div className={styles.dishTextCol}>
                  <button
                    type="button"
                    className={styles.dishLink}
                    onClick={() => onOpenDishModal?.(dish, mealType, dish)}
                    title="Bấm để xem chi tiết nguyên liệu món ăn này"
                  >
                    <span className={styles.dishName}>{dish.name}</span>
                    <ChevronRight size={14} className={styles.rowChevron} aria-hidden="true" />
                  </button>

                  {/* Món thay thế dị ứng: đặt dưới món bị thay, trong ngoặc, in nghiêng màu đen */}
                  {alt && (
                    <div className={styles.substituteRow}>
                      <button
                        type="button"
                        className={styles.substituteLink}
                        onClick={() => onOpenDishModal?.(alt, mealType, dish)}
                        title={`Bấm để xem nguyên liệu món thay thế${alt.allergyGroup ? ` (Nhóm dị ứng: ${alt.allergyGroup})` : ""}`}
                      >
                        ({alt.name}
                        {altPortion && altPortion !== "-" ? ` · ${altPortion}` : ""})
                      </button>
                    </div>
                  )}
                </div>

                <span className={styles.portionBadge}>{cleanPortion(dish.portion)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

MealPanel.propTypes = {
  title: PropTypes.string.isRequired,
  dishes: PropTypes.array.isRequired,
  mealType: PropTypes.string.isRequired,
  variant: PropTypes.oneOf(["lunch", "afternoon"]).isRequired,
  emptyText: PropTypes.string.isRequired,
  onOpenDishModal: PropTypes.func.isRequired,
};

function MealDishesTable({
  meals,
  lunchDishes,
  snackDishes,
  onOpenDishModal,
}) {
  const resolvedMeals =
    Array.isArray(meals) && meals.length > 0
      ? meals
      : [
          {
            mealType: "LUNCH",
            label: mealLabel("LUNCH", []),
            dishes: lunchDishes || [],
          },
          {
            mealType: "AFTERNOON",
            label: mealLabel("AFTERNOON", []),
            dishes: snackDishes || [],
          },
        ];

  return (
    <div className={styles.cardContainer}>
      <div className={styles.mealsGrid}>
        {resolvedMeals.map((meal) => {
          const isLunch = meal.mealType === "LUNCH";
          return (
            <MealPanel
              key={meal.mealType}
              title={meal.label}
              dishes={meal.dishes || []}
              mealType={meal.mealType}
              variant={isLunch ? "lunch" : "afternoon"}
              emptyText="Chưa có món cho bữa này."
              onOpenDishModal={onOpenDishModal}
            />
          );
        })}
      </div>
    </div>
  );
}

MealDishesTable.propTypes = {
  meals: PropTypes.arrayOf(
    PropTypes.shape({
      mealType: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      dishes: PropTypes.array,
    }),
  ),
  lunchDishes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      portion: PropTypes.string,
      mainIngredientsText: PropTypes.string,
      alternativeDish: PropTypes.object,
    }),
  ),
  snackDishes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      portion: PropTypes.string,
      mainIngredientsText: PropTypes.string,
      alternativeDish: PropTypes.object,
    }),
  ),
  onOpenDishModal: PropTypes.func.isRequired,
};

MealDishesTable.defaultProps = {
  meals: [],
  lunchDishes: [],
  snackDishes: [],
};

export default MealDishesTable;
