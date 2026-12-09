import React from "react"
import PropTypes from "prop-types"
import { Button } from "@mui/material"
import { ScanLine, Truck } from "lucide-react"
import { PageTitleBar, listToolbarStyles as lt } from "src/components/ListToolbar"

export default function DeliveryHeader({ onScan }) {
  return (
    <>
      <PageTitleBar
        icon={<Truck size={20} />}
        title="Giao Hàng Nguyên Liệu"
        actions={
          onScan && (
            <Button variant="outlined" startIcon={<ScanLine size={16} aria-hidden="true" />} onClick={onScan}>
              Quét mã QR
            </Button>
          )
        }
      />
      <div className={lt.metaLine}>
        Theo dõi tình hình giao hàng và kiểm tra thông tin nguyên liệu được cung cấp bởi các nhà cung cấp.
      </div>
    </>
  )
}

DeliveryHeader.propTypes = { onScan: PropTypes.func }
