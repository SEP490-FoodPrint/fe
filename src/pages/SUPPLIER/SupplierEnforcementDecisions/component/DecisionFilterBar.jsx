import React from "react"
import PropTypes from "prop-types"
import { MenuItem, TextField } from "@mui/material"
import { DECISION_STATUS_FILTER_OPTIONS } from "./decisionMeta"
import styles from "./DecisionFilterBar.module.scss"

function DecisionFilterBar({ statusFilter, pageCount, loading, onStatusChange }) {
  return (
    <div className={styles.filterBar} role="search" aria-label="Bộ lọc quyết định chế tài">
      <TextField
        id="supplier-decision-status-filter"
        select
        size="small"
        label="Trạng thái"
        className={styles.selectField}
        value={statusFilter}
        onChange={event => onStatusChange(event.target.value)}
      >
        {DECISION_STATUS_FILTER_OPTIONS.map(option => (
          <MenuItem key={option.value} value={option.value}>
            {option.label}
          </MenuItem>
        ))}
      </TextField>

      <span className={styles.countSummary} aria-live="polite">
        {loading ? "Đang tải..." : `${pageCount} quyết định trong trang`}
      </span>
    </div>
  )
}

DecisionFilterBar.propTypes = {
  statusFilter: PropTypes.string.isRequired,
  pageCount: PropTypes.number.isRequired,
  loading: PropTypes.bool,
  onStatusChange: PropTypes.func.isRequired,
}

export default DecisionFilterBar
