import React from "react"
import PropTypes from "prop-types"
import {
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  CalendarDays,
  CookingPot,
  Check,
  ArrowRight,
  Utensils,
} from "lucide-react"
import { Button } from "@mui/material"
import CleanSelect from "src/components/CleanSelect"
import { mealTone } from "src/utils/schoolMeals"
import styles from "./KitchenMenuHeader.module.scss"

export default function KitchenMenuHeader({
  menuTitle = "Thực đơn tuần",
  targetScope = "Toàn trường (Khối 1 – 5)",
  academicYear = "",
  approved = false,
  academicYearOptions = [],
  onAcademicYearChange,
  week,
  weeks = [],
  onWeekChange,
  onPrevWeek,
  onNextWeek,
  isFirstWeek = false,
  isLastWeek = false,
  totalDishes = 0,
  mealTypeFilter = "ALL",
  onMealTypeFilterChange,
  mealOptions = [],
  gradeOptions = [],
  gradeId = "",
  onGradeChange,
  gradeLoading = false,
  gradeError = "",
  onOpenBatches,
}) {

  return (
    <div className={styles.headerContainer}>
      {/* HÀNG 1: Tiêu đề động & Khối lớp & Huy hiệu Đã duyệt BGH & Phím tắt Lô chế biến */}
      <div className={styles.topRow}>
        <div className={styles.titleGroup}>
          <div className={styles.clocheIconWrap}>
            <Utensils size={16} className={styles.clocheIcon} />
          </div>

          <span className={styles.verticalDivider} />

          <h1 className={styles.heading}>{menuTitle || "Thực đơn tuần"}</h1>

          {approved && (
            <span className={styles.approvedBadge}>
              <Check size={12} className={styles.checkIcon} />
              <span>Đã duyệt BGH</span>
            </span>
          )}

          {targetScope && (
            <span className={styles.targetScopeBadge} title="Khối lớp áp dụng">
              • {targetScope}
            </span>
          )}
        </div>

        {/* Nút Điều Hướng Sang Lô Chế Biến */}
        <div className={styles.topActions}>
          <Button
            variant="outlined"
            size="small"
            className={styles.actionBtnPrimary}
            onClick={onOpenBatches}
            endIcon={<ArrowRight size={14} />}
          >
            Lô chế biến
          </Button>
        </div>
      </div>

      {/* Bộ lọc Năm học | Tuần | Khối | Ca ăn | Tổng số món */}
      <div className={styles.controlRow}>
        <div className={styles.controlLeft}>
          {/* 1. Bộ lọc Năm học (đồng bộ từ thiết lập BGH) */}
          <div className={styles.selectWrapperAcademicYear}>
            <GraduationCap size={15} className={styles.selectIcon} aria-hidden="true" />
            <CleanSelect
              wideLeftIcon
              value={academicYear}
              onChange={(e) => onAcademicYearChange?.(e.target.value)}
              title="Chọn năm học"
              aria-label="Chọn năm học"
            >
              {academicYearOptions.map((ay) => (
                <option key={ay.academicYear} value={ay.academicYear}>
                  {ay.label || `Năm học ${ay.academicYear}`}
                </option>
              ))}
            </CleanSelect>
          </div>

          {/* 2. Cụm điều hướng tuần học đường: Nút < + Dropdown chọn tuần + Nút > */}
          <div className={styles.weekControlBox}>
            <button
              type="button"
              className={styles.weekArrowBtn}
              onClick={onPrevWeek}
              disabled={isFirstWeek}
              aria-label="Tuần trước"
              title="Tuần trước"
            >
              <ChevronLeft size={16} />
            </button>

            <div className={styles.weekSelectMiddle}>
              <CalendarDays size={14} className={styles.selectIconMiddle} aria-hidden="true" />
              <CleanSelect
                borderless
                wideLeftIcon
                value={String(week)}
                onChange={(e) => onWeekChange?.(Number(e.target.value))}
                title="Chọn tuần học trong năm học"
                aria-label="Chọn tuần học trong năm học"
                style={{ fontWeight: 600 }}
              >
                {weeks.map((w) => (
                  <option key={w.key || w.isoWeek} value={w.isoWeek}>
                    {w.label}
                  </option>
                ))}
              </CleanSelect>
            </div>

            <button
              type="button"
              className={styles.weekArrowBtn}
              onClick={onNextWeek}
              disabled={isLastWeek}
              aria-label="Tuần sau"
              title="Tuần sau"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <span className={styles.inlineDivider} />

          {/* 4. Bộ lọc Ca ăn (Tất cả / Bữa trưa / Bữa xế) */}
          <div className={styles.selectWrapperScope}>
            <GraduationCap size={15} className={styles.selectIcon} aria-hidden="true" />
            <CleanSelect
              wideLeftIcon
              value={gradeId}
              onChange={(event) => onGradeChange?.(event.target.value)}
              disabled={gradeLoading}
              aria-label="Lọc thực đơn theo khối"
            >
              <option value="">
                {gradeLoading ? "Đang tải khối…" : "Tất cả khối"}
              </option>
              {gradeOptions.map((grade) => (
                <option key={grade.id} value={grade.id}>
                  {grade.name}
                </option>
              ))}
              {!gradeLoading && !gradeOptions.length && (
                <option disabled>
                  {gradeError ? "Chưa tải được khối" : "Chưa cấu hình khối"}
                </option>
              )}
            </CleanSelect>
          </div>

          <div
            className={styles.mealFilterSegment}
            role="group"
            aria-label="Bộ lọc ca ăn"
          >
            <button
              type="button"
              className={`${styles.filterSegmentBtn} ${
                mealTypeFilter === "ALL" ? styles.filterSegmentBtnActive : ""
              }`}
              onClick={() => onMealTypeFilterChange?.("ALL")}
            >
              Tất cả
            </button>
            {mealOptions.map((option) => (
              <button
                key={option.code}
                type="button"
                className={`${styles.filterSegmentBtn} ${
                  mealTypeFilter === option.code
                    ? mealTone(option.code, mealOptions) === "secondary"
                      ? styles.filterSegmentAfternoonActive
                      : styles.filterSegmentLunchActive
                    : ""
                }`}
                onClick={() => onMealTypeFilterChange?.(option.code)}
              >
                {option.label}
              </button>
            ))}
          </div>

          <span className={styles.inlineDivider} />

          {/* 5. KPI thống kê tổng số món */}
          <div className={styles.kpiInlineGroup}>
            <div className={styles.kpiInlineItem}>
              <CookingPot size={14} className={styles.kpiIcon} />
              <span className={styles.kpiText}>
                <strong>{totalDishes}</strong> món
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

KitchenMenuHeader.propTypes = {
  menuTitle: PropTypes.string,
  targetScope: PropTypes.string,
  academicYear: PropTypes.string,
  academicYearOptions: PropTypes.array,
  onAcademicYearChange: PropTypes.func,
  week: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  weeks: PropTypes.array,
  onWeekChange: PropTypes.func,
  onPrevWeek: PropTypes.func,
  onNextWeek: PropTypes.func,
  isFirstWeek: PropTypes.bool,
  isLastWeek: PropTypes.bool,
  totalDishes: PropTypes.number,
  mealTypeFilter: PropTypes.string,
  onMealTypeFilterChange: PropTypes.func,
  mealOptions: PropTypes.arrayOf(
    PropTypes.shape({ code: PropTypes.string, label: PropTypes.string }),
  ),
  gradeOptions: PropTypes.array,
  gradeId: PropTypes.string,
  onGradeChange: PropTypes.func,
  gradeLoading: PropTypes.bool,
  gradeError: PropTypes.string,
  onOpenBatches: PropTypes.func,
}
