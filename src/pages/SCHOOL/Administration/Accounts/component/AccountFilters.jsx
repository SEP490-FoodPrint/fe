import React from "react"
import { Search, X, RotateCcw, ChevronDown } from "lucide-react"
import { DEPARTMENT_CONFIGS, ACCOUNT_STATUSES } from "../accountsData"
import styles from "./AccountFilters.module.scss"

/**
 * AccountFilters - Thanh tìm kiếm và lọc danh sách tài khoản các ban
 */
function AccountFilters({
  searchTerm,
  onSearchChange,
  departmentFilter,
  onDepartmentChange,
  statusFilter,
  onStatusChange,
  onResetFilters,
  totalResults = 0,
  totalAccounts = 0,
}) {
  const hasActiveFilters =
    Boolean(searchTerm) || departmentFilter !== "ALL" || statusFilter !== "ALL"

  const countLabel =
    hasActiveFilters && totalResults !== totalAccounts
      ? `${totalResults} / ${totalAccounts} tài khoản`
      : `${totalResults} tài khoản`

  return (
    <div className={styles.filterContainer} role="search" aria-label="Tìm kiếm và lọc tài khoản">
      <div className={styles.controlsGroup}>
        <div className={styles.searchBox}>
          <Search size={16} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Tìm theo họ tên, email, số điện thoại..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Tìm kiếm tài khoản"
          />
          {searchTerm && (
            <button
              type="button"
              className={styles.clearBtn}
              onClick={() => onSearchChange("")}
              title="Xóa tìm kiếm"
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className={styles.selectWrapper}>
          <label htmlFor="dept-select" className={styles.visuallyHidden}>
            Lọc theo ban
          </label>
          <select
            id="dept-select"
            value={departmentFilter}
            onChange={(e) => onDepartmentChange(e.target.value)}
            className={styles.selectControl}
            aria-label="Lọc theo ban"
          >
            <option value="ALL">Tất cả các ban</option>
            {DEPARTMENT_CONFIGS.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.label}
              </option>
            ))}
          </select>
          <ChevronDown size={15} className={styles.arrowIcon} aria-hidden="true" />
        </div>

        <div className={styles.selectWrapper}>
          <label htmlFor="status-select" className={styles.visuallyHidden}>
            Lọc theo trạng thái
          </label>
          <select
            id="status-select"
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            className={styles.selectControl}
            aria-label="Lọc theo trạng thái"
          >
            <option value="ALL">Tất cả trạng thái</option>
            {Object.values(ACCOUNT_STATUSES).map((st) => (
              <option key={st.key} value={st.key}>
                {st.label}
              </option>
            ))}
          </select>
          <ChevronDown size={15} className={styles.arrowIcon} aria-hidden="true" />
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            className={styles.resetBtn}
            onClick={onResetFilters}
            title="Xóa tất cả điều kiện lọc"
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Xóa bộ lọc</span>
          </button>
        )}
      </div>

      <span className={styles.resultCount}>{countLabel}</span>
    </div>
  )
}

export default AccountFilters
