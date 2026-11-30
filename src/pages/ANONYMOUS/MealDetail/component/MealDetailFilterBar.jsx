import React from "react";
import PropTypes from "prop-types";
import { Calendar, CalendarDays, Layers, QrCode, Utensils } from "lucide-react";
import { FormControl, InputAdornment, MenuItem, Select, Typography } from "@mui/material";
import styles from "./MealDetailFilterBar.module.scss";

function compactWeekRange(rangeStr) {
  if (!rangeStr) return "";
  // Rút gọn "23/11/2026 - 27/11/2026" -> "23/11 - 27/11/2026" cho gọn trên 1 hàng tiêu đề
  return String(rangeStr).replace(/(\d{2}\/\d{2})\/\d{4}\s*-\s*(\d{2}\/\d{2}\/\d{4})/, "$1 - $2");
}

function MealDetailFilterBar({
  menuTitle,
  totalDishes,
  availableWeeks,
  selectedWeekStartDate,
  onSelectWeek,
  daysInWeek,
  selectedDate,
  onSelectDate,
  gradeBlocks,
  selectedBlockId,
  onSelectBlock,
  onOpenTraceModal,
}) {
  const hasBlocks = Array.isArray(gradeBlocks) && gradeBlocks.length > 0;

  return (
    <section className={styles.filterSection} aria-label="Tiêu đề thực đơn và bộ lọc">
      <div className={styles.sectionInner}>
        {/* Tiêu đề thực đơn nằm phía trên thanh bộ lọc */}
        <div className={styles.titleRow}>
          <div className={styles.titleWithIcon}>
            <span className={styles.utensilsBadge} aria-hidden="true">
              <Utensils size={19} />
            </span>
            <Typography variant="h2" className={styles.menuTitle}>
              {menuTitle || "Thực đơn bữa ăn học đường"}
            </Typography>
          </div>

          {totalDishes > 0 && (
            <div className={styles.summaryPill}>
              <span className={styles.summaryDot} aria-hidden="true" />
              <span>{totalDishes} món trong ngày</span>
            </div>
          )}
        </div>

        <div className={styles.filterContainer}>
          {/* Khối bộ lọc tích hợp Tuần · Ngày · Khối trên cùng 1 hàng */}
          <div className={styles.titleBarGroup}>
            {/* Chọn Tuần */}
            <FormControl className={`${styles.segmentControl} ${styles.weekControl}`}>
              <Select
                id="week-select"
                value={selectedWeekStartDate || ""}
                onChange={(e) => onSelectWeek && onSelectWeek(e.target.value)}
                displayEmpty
                className={styles.muiSelect}
                aria-label="Chọn tuần"
                startAdornment={
                  <InputAdornment position="start" className={styles.adornment}>
                    <Calendar size={19} />
                  </InputAdornment>
                }
                renderValue={(val) => {
                  const found = availableWeeks.find((w) => w.weekStartDate === val);
                  if (!found) {
                    return <span className={styles.placeholderText}>Chọn tuần</span>;
                  }
                  const shortTitle = (found.title || `Tuần ${found.weekNumber}`).replace(/^Thực đơn\s+/i, "");
                  const shortRange = compactWeekRange(found.weekRange);
                  return (
                    <span className={styles.selectedValueWrap}>
                      <span className={styles.primaryValue}>{shortTitle}</span>
                      {shortRange && <span className={styles.secondaryValue}>({shortRange})</span>}
                    </span>
                  );
                }}
                MenuProps={{
                  PaperProps: { className: styles.dropdownPaper },
                }}
              >
                {availableWeeks.length === 0 ? (
                  <MenuItem value="" disabled className={styles.emptyItem}>
                    Chưa có tuần thực đơn
                  </MenuItem>
                ) : (
                  availableWeeks.map((w) => (
                    <MenuItem
                      key={w.id || w.weekStartDate}
                      value={w.weekStartDate}
                      className={styles.menuItem}
                    >
                      <span className={styles.weekTitle}>
                        {w.title || `Tuần ${w.weekNumber}`}
                      </span>
                      {w.weekRange && (
                        <span className={styles.weekRange}>({w.weekRange})</span>
                      )}
                    </MenuItem>
                  ))
                )}
              </Select>
            </FormControl>

            <span className={styles.segmentDivider} aria-hidden="true" />

            {/* Chọn Ngày */}
            <FormControl className={`${styles.segmentControl} ${styles.dayControl}`}>
              <Select
                id="day-select"
                value={selectedDate || ""}
                onChange={(e) => onSelectDate && onSelectDate(e.target.value)}
                displayEmpty
                className={styles.muiSelect}
                aria-label="Chọn ngày trong tuần"
                startAdornment={
                  <InputAdornment position="start" className={styles.adornment}>
                    <CalendarDays size={19} />
                  </InputAdornment>
                }
                renderValue={(val) => {
                  const found = daysInWeek.find((d) => d.date === val);
                  if (!found) {
                    return <span className={styles.placeholderText}>Chọn ngày</span>;
                  }
                  return (
                    <span className={styles.selectedValueWrap}>
                      <span className={styles.primaryValue}>
                        {found.dayOfWeek}, {found.dayOfMonth}
                      </span>
                    </span>
                  );
                }}
                MenuProps={{
                  PaperProps: { className: styles.dropdownPaper },
                }}
              >
                {daysInWeek.length === 0 ? (
                  <MenuItem value="" disabled className={styles.emptyItem}>
                    Không có ngày trong tuần
                  </MenuItem>
                ) : (
                  daysInWeek.map((day) => (
                    <MenuItem
                      key={day.date}
                      value={day.date}
                      className={styles.menuItem}
                    >
                      <span className={styles.dayText}>
                        {day.dayOfWeek}, {day.dayOfMonth}
                      </span>
                      <span
                        className={`${styles.dayBadge} ${
                          day.hasMenu ? styles.dayBadgeAvailable : styles.dayBadgeOff
                        }`}
                      >
                        {day.hasMenu ? "Có thực đơn" : "Nghỉ bán trú"}
                      </span>
                    </MenuItem>
                  ))
                )}
              </Select>
            </FormControl>

            <span className={styles.segmentDivider} aria-hidden="true" />

            {/* Chọn Khối */}
            <FormControl className={`${styles.segmentControl} ${styles.blockControl}`}>
              <Select
                id="block-select"
                value={hasBlocks ? selectedBlockId || "" : ""}
                onChange={(e) => onSelectBlock && onSelectBlock(e.target.value)}
                displayEmpty
                disabled={!hasBlocks}
                className={styles.muiSelect}
                aria-label="Chọn khối"
                startAdornment={
                  <InputAdornment position="start" className={styles.adornment}>
                    <Layers size={19} />
                  </InputAdornment>
                }
                renderValue={(val) => {
                  if (!hasBlocks) {
                    return <span className={styles.placeholderText}>Chưa có khối</span>;
                  }
                  const found = gradeBlocks.find((b) => b.id === val);
                  return (
                    <span className={styles.selectedValueWrap}>
                      <span className={styles.primaryValue}>
                        {found?.name || "Chọn khối"}
                      </span>
                    </span>
                  );
                }}
                MenuProps={{
                  PaperProps: { className: styles.dropdownPaper },
                }}
              >
                {!hasBlocks ? (
                  <MenuItem value="" disabled className={styles.emptyItem}>
                    Không có khối nào
                  </MenuItem>
                ) : (
                  gradeBlocks.map((b) => (
                    <MenuItem key={b.id} value={b.id} className={styles.menuItem}>
                      <span className={styles.blockTitle}>{b.name}</span>
                      {b.description && (
                        <span className={styles.blockDesc}>({b.description})</span>
                      )}
                    </MenuItem>
                  ))
                )}
              </Select>
            </FormControl>
          </div>

          {onOpenTraceModal && (
            <button
              type="button"
              className={styles.traceBtn}
              onClick={onOpenTraceModal}
              title="Truy xuất nguồn gốc bữa ăn của khối"
            >
              <QrCode size={18} />
              <span>Truy xuất theo khối</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

MealDetailFilterBar.propTypes = {
  menuTitle: PropTypes.string,
  totalDishes: PropTypes.number,
  availableWeeks: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      weekStartDate: PropTypes.string.isRequired,
      weekRange: PropTypes.string,
      title: PropTypes.string,
      weekNumber: PropTypes.number,
    }),
  ),
  selectedWeekStartDate: PropTypes.string,
  onSelectWeek: PropTypes.func.isRequired,
  daysInWeek: PropTypes.arrayOf(
    PropTypes.shape({
      date: PropTypes.string.isRequired,
      dayOfWeek: PropTypes.string.isRequired,
      dayOfMonth: PropTypes.string.isRequired,
      hasMenu: PropTypes.bool,
      isWeekend: PropTypes.bool,
    }),
  ),
  selectedDate: PropTypes.string,
  onSelectDate: PropTypes.func.isRequired,
  gradeBlocks: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      description: PropTypes.string,
    }),
  ),
  selectedBlockId: PropTypes.string,
  onSelectBlock: PropTypes.func.isRequired,
  onOpenTraceModal: PropTypes.func,
};

MealDetailFilterBar.defaultProps = {
  menuTitle: "Thực đơn bữa ăn học đường",
  totalDishes: 0,
  availableWeeks: [],
  selectedWeekStartDate: "",
  daysInWeek: [],
  selectedDate: "",
  gradeBlocks: [],
  selectedBlockId: "",
  onOpenTraceModal: null,
};

export default MealDetailFilterBar;
