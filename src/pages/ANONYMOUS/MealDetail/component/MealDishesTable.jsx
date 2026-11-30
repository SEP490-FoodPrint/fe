import React from "react";
import PropTypes from "prop-types";
import { ChevronRight } from "lucide-react";
import logo from "src/assets/images/logo.png";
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
  onTraceDish,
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
            const traceLabel = onTraceDish
              ? `Truy xuất nguồn gốc món ${dish.name}`
              : "Chọn khối để truy xuất nguồn gốc món";

            return (
              <li key={dish.id || `${mealType}-${index}`} className={styles.dishRow}>
                <div className={styles.dishTextCol}>
                  <button
                    type="button"
                    className={styles.dishLink}
                    onClick={() => onOpenDishModal && onOpenDishModal(dish)}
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
                        onClick={() => onOpenDishModal && onOpenDishModal(alt)}
                        title={`Bấm để xem nguyên liệu món thay thế${alt.allergyGroup ? ` (Nhóm dị ứng: ${alt.allergyGroup})` : ""}`}
                      >
                        ({alt.name}
                        {altPortion && altPortion !== "-" ? ` · ${altPortion}` : ""})
                      </button>
                    </div>
                  )}
                </div>

                {/* Bên phải: Định lượng + Nút truy xuất (biểu tượng + chữ Truy xuất nhảy nhẹ) */}
                <div className={styles.dishActions}>
                  <span className={styles.portionBadge}>{cleanPortion(dish.portion)}</span>

                  <button
                    type="button"
                    className={styles.dishTraceAction}
                    disabled={!onTraceDish}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onTraceDish) onTraceDish(dish, mealType);
                    }}
                    title={traceLabel}
                    aria-label={traceLabel}
                  >
                    <img src={logo} alt="" className={styles.traceLogo} width={18} height={18} />
                    <span className={styles.traceText}>Truy xuất</span>
                  </button>
                </div>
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
  mealType: PropTypes.oneOf(["LUNCH", "AFTERNOON"]).isRequired,
  variant: PropTypes.oneOf(["lunch", "afternoon"]).isRequired,
  emptyText: PropTypes.string.isRequired,
  onOpenDishModal: PropTypes.func.isRequired,
  onTraceDish: PropTypes.func,
};

function MealDishesTable({
  lunchDishes,
  snackDishes,
  onOpenDishModal,
  onTraceDish,
}) {
  return (
    <div className={styles.cardContainer}>
      {/* Hiển thị đồng thời cả Bữa trưa & Bữa xế */}
      <div className={styles.mealsGrid}>
        <MealPanel
          title="Bữa trưa"
          dishes={lunchDishes}
          mealType="LUNCH"
          variant="lunch"
          emptyText="Chưa có món cho bữa trưa."
          onOpenDishModal={onOpenDishModal}
          onTraceDish={onTraceDish}
        />

        <MealPanel
          title="Bữa xế"
          dishes={snackDishes}
          mealType="AFTERNOON"
          variant="afternoon"
          emptyText="Chưa có món cho bữa xế."
          onOpenDishModal={onOpenDishModal}
          onTraceDish={onTraceDish}
        />
      </div>
    </div>
  );
}

MealDishesTable.propTypes = {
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
  onTraceDish: PropTypes.func,
};

MealDishesTable.defaultProps = {
  lunchDishes: [],
  snackDishes: [],
  onTraceDish: null,
};

export default MealDishesTable;
