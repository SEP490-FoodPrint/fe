import React from "react"
import PropTypes from "prop-types"
import { InputAdornment, TextField } from "@mui/material"
import { Search } from "lucide-react"
import { InlineSelect, listToolbarStyles } from "src/components/ListToolbar"

const TIME_OPTIONS = [
  { value: "today_forward", label: "Sắp tới" },
  { value: "all", label: "Tất cả các ngày" },
  { value: "past", label: "Đã qua" },
]

// Giá trị khớp trạng thái tổng của phiếu (IngredientOrderService)
const STATUS_OPTIONS = [
  { value: "all", label: "Tất cả" },
  { value: "CREATED", label: "Chờ NCC xác nhận" },
  { value: "CONFIRMED", label: "NCC đã xác nhận" },
  { value: "IN_TRANSIT", label: "NCC đang vận chuyển" },
  { value: "INSPECTING", label: "Đang kiểm tra 4 bên" },
  { value: "APPROVED", label: "Đã duyệt & vào bếp" },
  { value: "REJECTED", label: "Bị từ chối / Giao lại" },
  { value: "CANCELLED", label: "Đã hủy" },
]

/** Lọc thời gian và trạng thái (đợt lọc bằng các nút ở DeliveryStatsRail). */
export default function DeliveryFilterStrip({ filters, onFilterChange }) {
  return (
    <>
      <TextField
        size="small"
        placeholder="Tìm mã phiếu, NCC, thực đơn..."
        value={filters.search || ""}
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
        name="Thời gian"
        value={filters.timeScope || "today_forward"}
        options={TIME_OPTIONS}
        onChange={value => onFilterChange("timeScope", value)}
      />
      <InlineSelect
        name="Nghiệm thu"
        value={filters.status || "all"}
        options={STATUS_OPTIONS}
        onChange={value => onFilterChange("status", value)}
      />
    </>
  )
}

DeliveryFilterStrip.propTypes = {
  filters: PropTypes.shape({
    search: PropTypes.string,
    batchType: PropTypes.string,
    status: PropTypes.string,
    timeScope: PropTypes.string,
  }).isRequired,
  onFilterChange: PropTypes.func.isRequired,
}
