import React from "react"
import PropTypes from "prop-types"
import { InputAdornment, TextField } from "@mui/material"
import { Search } from "lucide-react"
import { InlineSelect, listToolbarStyles } from "src/components/ListToolbar"

const KIND_OPTIONS = [
  { value: "all", label: "Tất cả" },
  { value: "DRY_GOODS", label: "Đồ khô" },
  { value: "SEASONING", label: "Gia vị" },
]

/** Tìm kiếm và lọc tồn kho (mức tồn lọc bằng các nút ở WarehouseStatsRail). */
export default function WarehouseFilterStrip({ filters, categories = [], suppliers = [], onFilterChange }) {
  return (
    <>
      <TextField
        size="small"
        placeholder="Tìm tên, mã mặt hàng, NCC..."
        value={filters.search}
        onChange={e => onFilterChange("search", e.target.value)}
        className={listToolbarStyles.search}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Search size={16} color="#94a3b8" />
              </InputAdornment>
            ),
          },
        }}
      />
      <InlineSelect
        name="Loại"
        value={filters.dryStockKind || "all"}
        options={KIND_OPTIONS}
        onChange={value => onFilterChange("dryStockKind", value)}
        minWidth={140}
      />
      <InlineSelect
        name="Nhóm"
        value={filters.category || "all"}
        options={[{ value: "all", label: "Tất cả" }, ...categories.map(cat => ({ value: cat, label: cat }))]}
        onChange={value => onFilterChange("category", value)}
        minWidth={150}
      />
      <InlineSelect
        name="NCC"
        value={filters.supplierId || "all"}
        options={[{ value: "all", label: "Tất cả" }, ...suppliers.map(sup => ({ value: sup.id, label: sup.name }))]}
        onChange={value => onFilterChange("supplierId", value)}
        minWidth={150}
      />
    </>
  )
}

WarehouseFilterStrip.propTypes = {
  filters: PropTypes.shape({
    search: PropTypes.string,
    status: PropTypes.string,
    category: PropTypes.string,
    dryStockKind: PropTypes.string,
    supplierId: PropTypes.string,
  }).isRequired,
  categories: PropTypes.array,
  suppliers: PropTypes.array,
  onFilterChange: PropTypes.func.isRequired,
}
