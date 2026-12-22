import React from "react"
import PropTypes from "prop-types"
import { Close, Search } from "@mui/icons-material"
import CleanSelect from "src/components/CleanSelect"
import { RELATIONSHIP_STATUS_OPTIONS } from "src/services/SupplierSchoolService"
import styles from "./SchoolFilterBar.module.scss"

function SchoolFilterBar({
  searchQuery,
  statusFilter,
  visibleCount,
  totalCount,
  onSearchChange,
  onStatusChange,
}) {
  return (
    <div
      className={styles.filterBar}
      role="search"
      aria-label="Bộ lọc trường đã liên kết"
    >
      <div className={styles.searchControl}>
        <Search className={styles.searchIcon} aria-hidden="true" />
        <input
          id="supplier-school-search"
          type="search"
          className={styles.searchInput}
          placeholder="Tìm theo tên trường, mã trường, email hoặc SĐT..."
          value={searchQuery}
          onChange={event => onSearchChange(event.target.value)}
          aria-label="Tìm kiếm trường đã liên kết"
        />
        {searchQuery ? (
          <button
            type="button"
            className={styles.clearBtn}
            onClick={() => onSearchChange("")}
            aria-label="Xóa từ khóa tìm kiếm"
          >
            <Close className={styles.clearIcon} />
          </button>
        ) : null}
      </div>

      <div className={styles.filterRight}>
        <div className={styles.selectGroup}>
          <label
            className={styles.selectLabel}
            htmlFor="supplier-school-status-filter"
          >
            Liên kết
          </label>
          <CleanSelect
            id="supplier-school-status-filter"
            size="md"
            value={statusFilter}
            onChange={event => onStatusChange(event.target.value)}
            style={{ minWidth: 176, "--cs-font-weight": 500 }}
          >
            {RELATIONSHIP_STATUS_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </CleanSelect>
        </div>

        <span className={styles.countSummary}>
          {visibleCount === totalCount
            ? `${totalCount} trường`
            : `Hiển thị ${visibleCount}/${totalCount} trường`}
        </span>
      </div>
    </div>
  )
}

SchoolFilterBar.propTypes = {
  searchQuery: PropTypes.string.isRequired,
  statusFilter: PropTypes.string.isRequired,
  visibleCount: PropTypes.number.isRequired,
  totalCount: PropTypes.number.isRequired,
  onSearchChange: PropTypes.func.isRequired,
  onStatusChange: PropTypes.func.isRequired,
}

export default SchoolFilterBar
