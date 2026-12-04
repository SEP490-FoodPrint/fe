import React from "react"
import PropTypes from "prop-types"
import { Button } from "@mui/material"
import { PlusCircle, Warehouse } from "lucide-react"
import { PageTitleBar } from "src/components/ListToolbar"

/** Tiêu đề màn Đồ lưu kho kèm nút yêu cầu nhập (dùng chung cho cả 2 tab). */
export default function WarehouseHeader({ onOpenCreate }) {
  return (
    <PageTitleBar
      icon={<Warehouse size={20} />}
      title="Quản Lý Đồ Lưu Kho"
      actions={
        onOpenCreate && (
          <Button variant="contained" disableElevation startIcon={<PlusCircle size={16} />} onClick={onOpenCreate}>
            Tạo yêu cầu nhập đồ lưu kho
          </Button>
        )
      }
    />
  )
}

WarehouseHeader.propTypes = {
  onOpenCreate: PropTypes.func,
}
