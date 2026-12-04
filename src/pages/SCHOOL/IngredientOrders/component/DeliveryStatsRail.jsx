import React from "react"
import PropTypes from "prop-types"
import { FilterPills } from "src/components/ListToolbar"

/** Lọc nhanh theo đợt, kèm số phiếu. */
export default function DeliveryStatsRail({ stats, onFilterBatchType, activeBatchFilter }) {
  return (
    <FilterPills
      ariaLabel="Lọc theo đợt"
      value={activeBatchFilter}
      onChange={onFilterBatchType}
      items={[
        { id: "all", label: "Tất cả", count: stats.total || 0 },
        { id: "BATCH_1", label: "Đợt 1", count: stats.batch1Count || 0 },
        { id: "BATCH_2", label: "Đợt 2", count: stats.batch2Count || 0 },
        { id: "COMPLETED", label: "Đã duyệt & vào bếp", count: stats.completedCount || 0 },
      ]}
    />
  )
}

DeliveryStatsRail.propTypes = {
  stats: PropTypes.shape({
    total: PropTypes.number,
    batch1Count: PropTypes.number,
    batch2Count: PropTypes.number,
    completedCount: PropTypes.number,
  }).isRequired,
  onFilterBatchType: PropTypes.func.isRequired,
  activeBatchFilter: PropTypes.string,
}
