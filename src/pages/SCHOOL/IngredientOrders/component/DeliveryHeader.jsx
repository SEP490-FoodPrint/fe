import React from "react"
import PropTypes from "prop-types"
import { Button } from "@mui/material"
import { PlusCircle, Truck } from "lucide-react"
import { PageTitleBar } from "src/components/ListToolbar"

/**
 * Tiêu đề màn Đồ tươi kèm nút tạo yêu cầu Đợt 1 (theo tuần hoặc theo ngày, tùy cấu hình của BGH).
 * Đợt 2 tạo từ dòng phiếu Đợt 1 trong bảng sau khi Đợt 1 nhận đủ hàng.
 */
export default function DeliveryHeader({ onOpenWeekly, daily = false }) {
  return (
    <PageTitleBar
      icon={<Truck size={20} />}
      title="Yêu Cầu Nhập Hàng"
      actions={
        onOpenWeekly && (
          <Button variant="contained" disableElevation startIcon={<PlusCircle size={16} />} onClick={onOpenWeekly}>
            {daily ? "Tạo đơn Đợt 1" : "Tạo yêu cầu nhập hàng Đợt 1"}
          </Button>
        )
      }
    />
  )
}

DeliveryHeader.propTypes = {
  onOpenWeekly: PropTypes.func,
  daily: PropTypes.bool,
}
