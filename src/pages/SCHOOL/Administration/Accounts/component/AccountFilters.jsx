import React from "react"
import PropTypes from "prop-types"
import { Button, IconButton, InputAdornment, TextField } from "@mui/material"
import { RotateCcw, Search, X } from "lucide-react"
import {
  FilterPills,
  InlineSelect,
  ToolbarRow,
  listToolbarStyles,
} from "src/components/ListToolbar"
import { DEPARTMENT_CONFIGS } from "../accountsData"
import styles from "./AccountFilters.module.scss"

function AccountFilters({
  searchTerm,
  onSearchChange,
  departmentFilter,
  onDepartmentChange,
  statusFilter,
  onStatusChange,
  onResetFilters,
  statusCounts = { total: 0, active: 0, locked: 0, unverified: 0 },
  totalResults = 0,
}) {
  const hasActiveFilters =
    Boolean(searchTerm) || departmentFilter !== "ALL" || statusFilter !== "ALL"

  const statusPills = [
    { id: "ALL", label: "Tất cả", count: statusCounts.total },
    { id: "ACTIVE", label: "Đang hoạt động", count: statusCounts.active },
    { id: "LOCKED", label: "Tạm khóa", count: statusCounts.locked },
    ...(statusCounts.unverified > 0
      ? [{ id: "UNVERIFIED", label: "Chưa xác thực", count: statusCounts.unverified }]
      : []),
  ]

  const deptOptions = [
    { value: "ALL", label: "Tất cả" },
    ...DEPARTMENT_CONFIGS.map((dept) => ({
      value: dept.id,
      label: dept.label,
    })),
  ]

  return (
    <div className={styles.filterContainer} role="search" aria-label="Tìm kiếm và lọc tài khoản">
      <div className={styles.pillsRow}>
        <FilterPills
          items={statusPills}
          value={statusFilter}
          onChange={onStatusChange}
          ariaLabel="Lọc theo trạng thái tài khoản"
        />
        <span className={styles.resultCount}>
          {totalResults} tài khoản
        </span>
      </div>

      <ToolbarRow
        left={
          <TextField
            size="small"
            placeholder="Tìm theo họ tên, email, số điện thoại..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className={listToolbarStyles.search}
            slotProps={{
              input: {
                "aria-label": "Tìm kiếm tài khoản",
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={16} />
                  </InputAdornment>
                ),
                endAdornment: searchTerm ? (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      aria-label="Xóa từ khóa tìm kiếm"
                      onClick={() => onSearchChange("")}
                    >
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
              name="Ban"
              value={departmentFilter}
              options={deptOptions}
              onChange={onDepartmentChange}
              minWidth={210}
            />
            {hasActiveFilters && (
              <Button
                size="small"
                startIcon={<RotateCcw size={14} />}
                onClick={onResetFilters}
                className={styles.resetBtn}
              >
                Bỏ lọc
              </Button>
            )}
          </>
        }
      />
    </div>
  )
}

AccountFilters.propTypes = {
  searchTerm: PropTypes.string.isRequired,
  onSearchChange: PropTypes.func.isRequired,
  departmentFilter: PropTypes.string.isRequired,
  onDepartmentChange: PropTypes.func.isRequired,
  statusFilter: PropTypes.string.isRequired,
  onStatusChange: PropTypes.func.isRequired,
  onResetFilters: PropTypes.func.isRequired,
  statusCounts: PropTypes.shape({
    total: PropTypes.number,
    active: PropTypes.number,
    locked: PropTypes.number,
    unverified: PropTypes.number,
  }),
  totalResults: PropTypes.number,
}

export default AccountFilters
