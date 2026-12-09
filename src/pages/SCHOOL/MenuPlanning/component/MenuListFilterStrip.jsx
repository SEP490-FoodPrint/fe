import InlineError from "src/components/InlineError"
import React from "react"
import PropTypes from "prop-types"
import { IconButton, InputAdornment, TextField } from "@mui/material"
import { RotateCcw, Search, X } from "lucide-react"
import { InlineSelect, ToolbarRow, listToolbarStyles } from "src/components/ListToolbar"
import { mealLabel } from "src/utils/schoolMeals"

/** Bộ lọc chi tiết tuần (tìm kiếm, năm học, tuần, khối, ca ăn) cùng kiểu với các màn của Ban quản lý nguyên liệu. */
export default function MenuListFilterStrip({
  filters,
  onChangeFilter,
  onResetFilters,
  academicYearOptions = [],
  weeks = [],
  gradeOptions = [],
  gradeLoading = false,
  gradeError = "",
  onRetryGrades,
  meals = [],
}) {
  const { searchKeyword = "", academicYear = "", week = "", mealType = "all", gradeId = "" } = filters

  return (
    <>
      <ToolbarRow
        divider
        left={
          <TextField
            size="small"
            placeholder="Tìm tên món ăn, thực đơn hoặc mã TD..."
            value={searchKeyword}
            onChange={e => onChangeFilter("searchKeyword", e.target.value)}
            className={listToolbarStyles.search}
            sx={{ minWidth: { sm: 320 } }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={16} color="#94a3b8" />
                  </InputAdornment>
                ),
                endAdornment: searchKeyword ? (
                  <InputAdornment position="end">
                    <IconButton size="small" aria-label="Xóa từ khóa tìm kiếm" onClick={() => onChangeFilter("searchKeyword", "")}>
                      <X size={14} />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
          />
        }
        right={
          <>
            <InlineSelect
              name="Năm học"
              value={academicYear}
              disabled={academicYearOptions.length === 0}
              options={
                academicYearOptions.length
                  ? academicYearOptions.map(ay => ({ value: ay.academicYear, label: ay.label || `Năm học ${ay.academicYear}` }))
                  : [{ value: "", label: "Chưa có năm học" }]
              }
              onChange={value => onChangeFilter("academicYear", value)}
              minWidth={170}
            />
            <InlineSelect
              name="Tuần"
              value={String(week)}
              disabled={weeks.length === 0}
              options={
                weeks.length
                  ? weeks.map(w => ({ value: String(w.weekStartDate), label: w.label }))
                  : [{ value: "", label: "Chưa có tuần học" }]
              }
              onChange={value => onChangeFilter("week", value)}
              minWidth={200}
            />
            <InlineSelect
              name="Khối"
              value={gradeId || "all"}
              disabled={gradeLoading}
              options={[
                { value: "all", label: gradeLoading ? "Đang tải…" : "Tất cả" },
                ...gradeOptions.map(g => ({ value: g.id, label: g.name })),
              ]}
              onChange={value => onChangeFilter("gradeId", value === "all" ? "" : value)}
              minWidth={150}
            />
            <InlineSelect
              name="Ca ăn"
              value={mealType}
              options={[
                { value: "all", label: "Tất cả" },
                ...meals.map(meal => ({ value: meal.code, label: mealLabel(meal.code, meals, meal.name) })),
              ]}
              onChange={value => onChangeFilter("mealType", value)}
              minWidth={150}
            />
            <IconButton aria-label="Đặt lại bộ lọc" title="Đặt lại bộ lọc" onClick={onResetFilters} size="small">
              <RotateCcw size={16} />
            </IconButton>
          </>
        }
      />

      <InlineError messages={gradeError} onRetry={onRetryGrades} />
    </>
  )
}

MenuListFilterStrip.propTypes = {
  filters: PropTypes.object.isRequired,
  onChangeFilter: PropTypes.func.isRequired,
  onResetFilters: PropTypes.func,
  academicYearOptions: PropTypes.array,
  weeks: PropTypes.array,
  gradeOptions: PropTypes.array,
  gradeLoading: PropTypes.bool,
  gradeError: PropTypes.string,
  onRetryGrades: PropTypes.func,
  meals: PropTypes.array,
}
