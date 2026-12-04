import React from "react"
import PropTypes from "prop-types"
import { FilterPills } from "src/components/ListToolbar"

/** Lọc nhanh theo mức tồn kho, kèm số mặt hàng. */
export default function WarehouseStatsRail({ stats, activeFilter, onFilterChange }) {
  return (
    <FilterPills
      ariaLabel="Lọc theo mức tồn kho"
      value={activeFilter}
      onChange={onFilterChange}
      items={[
        { id: "all", label: "Tất cả", count: stats.total || 0 },
        { id: "CRITICAL_LOW", label: "Báo động (< 30%)", count: stats.criticalLowCount || 0 },
        { id: "WARNING", label: "Cần nhập (< 50%)", count: stats.warningCount || 0 },
        { id: "SAFE", label: "Đủ an toàn", count: stats.safeStockCount || 0 },
      ]}
    />
  )
}

WarehouseStatsRail.propTypes = {
  stats: PropTypes.shape({
    total: PropTypes.number,
    criticalLowCount: PropTypes.number,
    warningCount: PropTypes.number,
    safeStockCount: PropTypes.number,
  }).isRequired,
  activeFilter: PropTypes.string,
  onFilterChange: PropTypes.func.isRequired,
}
