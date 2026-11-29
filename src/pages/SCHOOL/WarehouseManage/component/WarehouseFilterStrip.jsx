import React from "react"
import PropTypes from "prop-types"
import { Box, TextField, MenuItem, InputAdornment, Button } from "@mui/material"
import { Search, PlusCircle } from "lucide-react"
import styles from "./WarehouseFilterStrip.module.scss"

export default function WarehouseFilterStrip({
  filters,
  categories = [],
  suppliers = [],
  onFilterChange,
  onOpenCreate,
}) {
  return (
    <Box className={styles.filterBar}>
      <Box className={styles.filterInputs}>
        <TextField
          size="small"
          placeholder="Tìm theo tên gạo, gia vị, mã mặt hàng, NCC..."
          value={filters.search}
          onChange={e => onFilterChange("search", e.target.value)}
          className={styles.searchInput}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={18} className={styles.searchIcon} />
                </InputAdornment>
              ),
            },
          }}
        />

        <TextField
          select
          size="small"
          label="Trạng thái định mức"
          value={filters.status}
          onChange={e => onFilterChange("status", e.target.value)}
          className={styles.selectInput}
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="all">Tất cả trạng thái</MenuItem>
          <MenuItem value="CRITICAL_LOW">Báo động cần nhập gấp (&lt; 30%)</MenuItem>
          <MenuItem value="WARNING">Cần nhập hàng (&lt; 50%)</MenuItem>
          <MenuItem value="SAFE">Đủ an toàn (&ge; 50%)</MenuItem>
        </TextField>

        <TextField
          select
          size="small"
          label="Loại lưu kho"
          value={filters.dryStockKind || "all"}
          onChange={e => onFilterChange("dryStockKind", e.target.value)}
          className={styles.selectInput}
        >
          <MenuItem value="all">Tất cả loại</MenuItem>
          <MenuItem value="DRY_GOODS">Đồ khô</MenuItem>
          <MenuItem value="SEASONING">Gia vị</MenuItem>
        </TextField>

        <TextField
          select
          size="small"
          label="Nhóm hàng"
          value={filters.category}
          onChange={e => onFilterChange("category", e.target.value)}
          className={styles.selectInput}
        >
          <MenuItem value="all">Tất cả nhóm hàng</MenuItem>
          {categories.map(cat => (
            <MenuItem key={cat} value={cat}>
              {cat}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          select
          size="small"
          label="Nhà cung cấp"
          value={filters.supplierId || "all"}
          onChange={e => onFilterChange("supplierId", e.target.value)}
          className={styles.selectInput}
        >
          <MenuItem value="all">Tất cả nhà cung cấp</MenuItem>
          {suppliers.map(sup => (
            <MenuItem key={sup.id} value={sup.id}>
              {sup.name}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      {onOpenCreate && (
        <Box className={styles.actionGroup}>
          <Button
            variant="contained"
            startIcon={<PlusCircle size={18} />}
            onClick={onOpenCreate}
            className={styles.createBtn}
          >
            Yêu cầu nhập đồ lưu kho
          </Button>
        </Box>
      )}
    </Box>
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
  onOpenCreate: PropTypes.func,
}
