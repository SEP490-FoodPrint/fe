import React from "react"
import PropTypes from "prop-types"
import { FilterPills } from "src/components/ListToolbar"

/** Lọc nhanh theo phân loại kho, kèm số nguyên liệu. */
export default function CatalogStatsRail({ stats, activeFilter, onFilterHandlingType }) {
  return (
    <FilterPills
      ariaLabel="Lọc theo phân loại kho"
      value={activeFilter}
      onChange={onFilterHandlingType}
      items={[
        { id: "all", label: "Tất cả", count: stats.total || 0 },
        { id: "DIRECT_USE", label: "Tươi sống", count: stats.directUse || 0 },
        { id: "DRY_STOCK", label: "Lưu kho", count: stats.dryStock || 0 },
        { id: "DRY_STOCK:DRY_GOODS", label: "Đồ khô", count: stats.dryGoods || 0 },
        { id: "DRY_STOCK:SEASONING", label: "Gia vị", count: stats.seasoning || 0 },
      ]}
    />
  )
}

CatalogStatsRail.propTypes = {
  stats: PropTypes.shape({
    total: PropTypes.number,
    directUse: PropTypes.number,
    dryStock: PropTypes.number,
    seasoning: PropTypes.number,
    dryGoods: PropTypes.number,
  }).isRequired,
  activeFilter: PropTypes.string,
  onFilterHandlingType: PropTypes.func.isRequired,
}
