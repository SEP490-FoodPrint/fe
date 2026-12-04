import React from "react"
import PropTypes from "prop-types"
import { InputAdornment, TextField } from "@mui/material"
import { Search } from "lucide-react"
import { InlineSelect, listToolbarStyles } from "src/components/ListToolbar"

/** Tìm kiếm và lọc NCC (phân loại kho lọc bằng các nút ở CatalogStatsRail). */
export default function CatalogFilterStrip({ filters, onFilterChange, suppliers = [] }) {
  return (
    <>
      <TextField
        size="small"
        placeholder="Tìm nguyên liệu, danh mục, NCC..."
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
        name="NCC"
        value={filters.supplierId || "all"}
        options={[{ value: "all", label: "Tất cả" }, ...suppliers.map(sup => ({ value: sup.id, label: sup.name }))]}
        onChange={value => onFilterChange("supplierId", value)}
        minWidth={160}
      />
    </>
  )
}

CatalogFilterStrip.propTypes = {
  filters: PropTypes.shape({
    search: PropTypes.string,
    handlingType: PropTypes.string,
    supplierId: PropTypes.string,
  }).isRequired,
  onFilterChange: PropTypes.func.isRequired,
  suppliers: PropTypes.array,
}
