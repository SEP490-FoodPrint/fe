import React from "react";
import PropTypes from "prop-types";
import { CircularProgress } from "@mui/material";
import DateField from "src/components/DateField";
import {
  CalendarDays,
  ChevronRight,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Sun,
  Sunset,
  UtensilsCrossed,
} from "lucide-react";
import styles from "./TraceabilityMenuSidebar.module.scss";

export const formatDMY = (iso) => {
  const [y, m, d] = String(iso || "").slice(0, 10).split("-");
  return d ? `${d}/${m}/${y}` : iso || "—";
};

/**
 * Cột trái cho màn Truy xuất BGH:
 * - Bộ lọc ngày/tháng/năm + chọn khối
 * - Danh sách món ăn của Bữa trưa & Bữa xế trong ngày
 */
export default function TraceabilityMenuSidebar({
  date,
  todayDate,
  onDateChange,
  grades,
  selectedGradeId,
  onGradeChange,
  dailyMenu,
  loadingMenu,
  menuError,
  selectedMealType,
  selectedDishId,
  onSelectDish,
  collapsed,
  onToggleCollapse,
}) {
  const isToday = date === todayDate;
  const lunchDishes = Array.isArray(dailyMenu?.lunch?.dishes)
    ? dailyMenu.lunch.dishes
    : [];
  const snackDishes = Array.isArray(dailyMenu?.snack?.dishes)
    ? dailyMenu.snack.dishes
    : [];

  const mealSections = [
    {
      mealType: "LUNCH",
      title: "Bữa trưa",
      Icon: Sun,
      dishes: lunchDishes,
    },
    {
      mealType: "AFTERNOON",
      title: "Bữa xế",
      Icon: Sunset,
      dishes: snackDishes,
    },
  ].filter((sec) => sec.dishes.length > 0);

  if (collapsed) {
    return (
      <aside
        className={`${styles.sidebar} ${styles.sidebarCollapsed}`}
        aria-label="Thực đơn theo ngày (đang thu gọn)"
      >
        <button
          type="button"
          className={styles.expandRailBtn}
          onClick={onToggleCollapse}
          title="Mở rộng thực đơn"
          aria-label="Mở rộng thực đơn"
          aria-expanded="false"
        >
          <PanelLeftOpen size={17} />
          <span className={styles.railLabel}>Thực đơn</span>
        </button>
      </aside>
    );
  }

  return (
    <aside className={styles.sidebar} aria-label="Thực đơn theo ngày">
      <div className={styles.headerBlock}>
        <div className={styles.titleRow}>
          <h2 className={styles.sidebarTitle}>
            {isToday ? "Thực đơn hôm nay" : "Thực đơn trong ngày"}
          </h2>
          <div className={styles.headerActions}>
            {!isToday && (
              <button
                type="button"
                className={styles.todayBtn}
                onClick={() => onDateChange(todayDate)}
                title="Quay về thực đơn hôm nay"
              >
                <RotateCcw size={12} />
                <span>Hôm nay</span>
              </button>
            )}
            <button
              type="button"
              className={styles.collapseBtn}
              onClick={onToggleCollapse}
              title="Thu gọn thực đơn"
              aria-label="Thu gọn thực đơn"
              aria-expanded="true"
            >
              <PanelLeftClose size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Bộ lọc ngày/tháng/năm & khối */}
      <div className={styles.filterGroup}>
        <div className={styles.fieldBox}>
          <span className={styles.fieldLabel} id="bgh-trace-date-label">
            <CalendarDays size={13} />
            <span>Ngày / tháng / năm</span>
          </span>
          {/* Hiển thị dd/mm/yyyy cố định, không theo ngôn ngữ của trình duyệt */}
          <DateField
            className={styles.dateField}
            value={date}
            onChange={(value) => {
              if (value) onDateChange(value);
            }}
          />
        </div>

        {grades.length > 0 && (
          <div className={styles.fieldBox}>
            <label className={styles.fieldLabel} htmlFor="bgh-trace-grade">
              <Layers size={13} />
              <span>Khối học</span>
            </label>
            <select
              id="bgh-trace-grade"
              className={styles.gradeSelect}
              value={selectedGradeId}
              onChange={(e) => onGradeChange(e.target.value)}
            >
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Danh sách món ăn trong ngày */}
      <div className={styles.menuBody}>
        {loadingMenu && (
          <div className={styles.stateBox}>
            <CircularProgress size={22} sx={{ color: "var(--color-primary)" }} />
            <span>Đang tải thực đơn...</span>
          </div>
        )}

        {!loadingMenu && menuError && (
          <div className={`${styles.stateBox} ${styles.errorState}`} role="alert">
            <span>Không tải được thực đơn của ngày đã chọn.</span>
          </div>
        )}

        {!loadingMenu && !menuError && mealSections.length === 0 && (
          <div className={styles.stateBox}>
            <UtensilsCrossed size={24} className={styles.emptyIcon} />
            <p className={styles.emptyTitle}>
              Chưa có thực đơn ngày {formatDMY(date)}
            </p>
            <p className={styles.emptyHint}>
              Chọn ngày/tháng/năm hoặc khối học khác ở bộ lọc phía trên.
            </p>
          </div>
        )}

        {!loadingMenu &&
          !menuError &&
          mealSections.map((section) => {
            const MealIcon = section.Icon;
            return (
              <div key={section.mealType} className={styles.mealSection}>
                <div className={styles.mealSectionHeader}>
                  <span className={styles.mealLabel}>
                    <MealIcon size={14} className={styles.mealIcon} />
                    <span>{section.title}</span>
                  </span>
                  <span className={styles.dishCount}>
                    {section.dishes.length} món
                  </span>
                </div>

                <ul className={styles.dishList}>
                  {section.dishes.map((dish) => {
                    const isActive =
                      selectedMealType === section.mealType &&
                      selectedDishId === dish.id;
                    return (
                      <li key={`${section.mealType}-${dish.id}`}>
                        <button
                          type="button"
                          className={`${styles.dishBtn} ${
                            isActive ? styles.dishActive : ""
                          }`}
                          aria-pressed={isActive}
                          onClick={() => onSelectDish(section.mealType, dish.id)}
                        >
                          <span className={styles.dishText}>
                            <span className={styles.dishName}>{dish.name}</span>
                          </span>
                          <ChevronRight
                            size={15}
                            className={styles.chevron}
                            aria-hidden="true"
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
      </div>
    </aside>
  );
}

TraceabilityMenuSidebar.propTypes = {
  date: PropTypes.string.isRequired,
  todayDate: PropTypes.string.isRequired,
  onDateChange: PropTypes.func.isRequired,
  grades: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string,
    }),
  ).isRequired,
  selectedGradeId: PropTypes.string.isRequired,
  onGradeChange: PropTypes.func.isRequired,
  dailyMenu: PropTypes.object,
  loadingMenu: PropTypes.bool,
  menuError: PropTypes.bool,
  selectedMealType: PropTypes.string,
  selectedDishId: PropTypes.string,
  onSelectDish: PropTypes.func.isRequired,
  collapsed: PropTypes.bool,
  onToggleCollapse: PropTypes.func,
};
