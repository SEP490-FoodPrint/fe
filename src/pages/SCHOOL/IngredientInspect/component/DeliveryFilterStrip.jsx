import React from "react"
import PropTypes from "prop-types"
import { Button, IconButton, InputAdornment, TextField } from "@mui/material"
import { Search, RotateCcw, X } from "lucide-react"
import { InlineSelect, ToolbarRow, listToolbarStyles as lt } from "src/components/ListToolbar"

const STATUS_OPTIONS = [
  { value: "ALL", label: "Tất cả" },
  { value: "CREATED", label: "Đã tạo" },
  { value: "IN_TRANSIT", label: "Đang vận chuyển" },
  { value: "ARRIVED", label: "Đã đến trường" },
  { value: "PENDING_APPROVAL", label: "Chờ phê duyệt" },
  { value: "APPROVED", label: "Đã phê duyệt" },
  { value: "REJECTED", label: "Bị từ chối" },
  { value: "RECEIVED", label: "Đã tiếp nhận" },
  { value: "CANCELLED", label: "Đã hủy" },
]

export default function DeliveryFilterStrip({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusChange,
  dateFilter,
  onDateChange,
  onResetFilters,
  hasActiveFilters,
}) {
  const todayString = React.useMemo(() => {
    const now = new Date()
    const offset = 7 * 60 * 60 * 1000
    return new Date(now.getTime() + offset).toISOString().slice(0, 10)
  }, [])

  return (
    <ToolbarRow
      divider
      left={
        <TextField
          size="small"
          placeholder="Tìm theo mã giao hàng hoặc nhà cung cấp..."
          value={searchTerm}
          onChange={e => onSearchChange(e.target.value)}
          className={lt.search}
          sx={{ minWidth: { sm: 340 } }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={16} color="#94a3b8" />
                </InputAdornment>
              ),
              endAdornment: searchTerm ? (
                <InputAdornment position="end">
                  <IconButton size="small" aria-label="Xóa từ khóa" onClick={() => onSearchChange("")}>
                    <X size={14} />
                  </IconButton>
                </InputAdornment>
              ) : null,
            },
          }}
        />
      }
      right={
        <>
          <InlineSelect
            name="Trạng thái"
            value={statusFilter}
            options={STATUS_OPTIONS}
            onChange={onStatusChange}
            minWidth={200}
          />
          <TextField
            type="date"
            size="small"
            value={dateFilter}
            onChange={e => onDateChange(e.target.value)}
            title="Lọc theo ngày giao hàng"
            className={lt.search}
            sx={{ minWidth: 170 }}
            slotProps={{
              htmlInput: { "aria-label": "Lọc theo ngày giao hàng" },
              input: {
                endAdornment: dateFilter ? (
                  <InputAdornment position="end">
                    <IconButton size="small" aria-label="Xem tất cả các ngày" title="Xem tất cả các ngày" onClick={() => onDateChange("")}>
                      <X size={14} />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
          />
          {dateFilter !== todayString && (
            <Button size="small" variant="outlined" onClick={() => onDateChange(todayString)} title="Xem giao hàng hôm nay">
              Hôm nay
            </Button>
          )}
          {hasActiveFilters && (
            <Button size="small" color="inherit" startIcon={<RotateCcw size={14} />} onClick={onResetFilters} title="Đặt lại bộ lọc về mặc định">
              Xóa bộ lọc
            </Button>
          )}
        </>
      }
    />
  )
}

DeliveryFilterStrip.propTypes = {
  searchTerm: PropTypes.string.isRequired,
  onSearchChange: PropTypes.func.isRequired,
  statusFilter: PropTypes.string.isRequired,
  onStatusChange: PropTypes.func.isRequired,
  dateFilter: PropTypes.string.isRequired,
  onDateChange: PropTypes.func.isRequired,
  onResetFilters: PropTypes.func.isRequired,
  hasActiveFilters: PropTypes.bool.isRequired,
}
