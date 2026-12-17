import React from "react";
import PropTypes from "prop-types";
import { FormControl, InputAdornment, MenuItem, Select } from "@mui/material";
import { CalendarDays, Layers, RotateCcw, Utensils } from "lucide-react";
import DateField from "src/components/DateField";
import { buildDailyMenuMealSections } from "../dailyMenuMeals";
import styles from "./TraceabilityFilterBar.module.scss";

/**
 * Thanh lọc ngang của màn Truy xuất BGH: ngày/tháng/năm, khối học, bữa và nút "Hôm nay".
 * Chọn bữa sẽ chuyển sang món đầu tiên của bữa đó.
 */
export default function TraceabilityFilterBar({
  date,
  todayDate,
  onDateChange,
  grades,
  selectedGradeId,
  onGradeChange,
  dailyMenu,
  schoolMeals = [],
  loadingMenu,
  menuError,
  selectedMealType,
  onSelectDish,
}) {
  const mealSections = buildDailyMenuMealSections(dailyMenu, schoolMeals);
  const hasMeals = !loadingMenu && !menuError && mealSections.length > 0;
  const mealPlaceholder = loadingMenu
    ? "Đang tải thực đơn..."
    : menuError
      ? "Không tải được thực đơn"
      : "Chưa có thực đơn";

  const handleMealChange = (mealType) => {
    const section = mealSections.find((sec) => sec.mealType === mealType);
    if (section?.dishes[0]) onSelectDish(mealType, section.dishes[0].id);
  };

  return (
    <section className={styles.bar} aria-label="Bộ lọc truy xuất nguồn gốc">
      <div className={styles.group}>
        <div className={`${styles.segment} ${styles.dateSegment}`}>
          <span className={styles.segmentIcon} aria-hidden="true">
            <CalendarDays size={18} />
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
          <>
            <span className={styles.divider} aria-hidden="true" />
            <FormControl className={styles.segment}>
              <Select
                value={selectedGradeId}
                onChange={(e) => onGradeChange(e.target.value)}
                className={styles.select}
                inputProps={{ "aria-label": "Khối học" }}
                startAdornment={
                  <InputAdornment position="start" className={styles.adornment}>
                    <Layers size={18} />
                  </InputAdornment>
                }
              >
                {grades.map((g) => (
                  <MenuItem key={g.id} value={g.id}>
                    {g.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </>
        )}

        <span className={styles.divider} aria-hidden="true" />
        <FormControl className={styles.segment}>
          <Select
            value={hasMeals ? selectedMealType || "" : ""}
            onChange={(e) => handleMealChange(e.target.value)}
            displayEmpty
            disabled={!hasMeals}
            className={styles.select}
            inputProps={{ "aria-label": "Bữa ăn" }}
            startAdornment={
              <InputAdornment position="start" className={styles.adornment}>
                <Utensils size={18} />
              </InputAdornment>
            }
            renderValue={(value) => {
              const found = mealSections.find((sec) => sec.mealType === value);
              return found ? (
                `${found.title} · ${found.dishes.length} món`
              ) : (
                <span className={styles.placeholder}>{mealPlaceholder}</span>
              );
            }}
          >
            {mealSections.map((sec) => (
              <MenuItem key={sec.mealType} value={sec.mealType}>
                {sec.title} · {sec.dishes.length} món
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </div>

      {date !== todayDate && (
        <button
          type="button"
          className={styles.todayBtn}
          onClick={() => onDateChange(todayDate)}
          title="Quay về thực đơn hôm nay"
        >
          <RotateCcw size={14} />
          <span>Hôm nay</span>
        </button>
      )}
    </section>
  );
}

TraceabilityFilterBar.propTypes = {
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
  schoolMeals: PropTypes.array,
  loadingMenu: PropTypes.bool,
  menuError: PropTypes.bool,
  selectedMealType: PropTypes.string,
  onSelectDish: PropTypes.func.isRequired,
};
