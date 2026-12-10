import React from "react"
import PropTypes from "prop-types"
import { Button } from "@mui/material"
import { ClipboardCheck, FileDown } from "lucide-react"
import { PageTitleBar, listToolbarStyles as lt } from "src/components/ListToolbar"
import { formatDate } from "src/utils/approvalWeek"

// Tiêu đề trang theo tuần đang xem: "Duyệt thực đơn tuần X (dd/mm/yyyy – dd/mm/yyyy)"
const pageTitle = ({ weekNumber, weekStartDate, weekEndDate }) => {
  if (!weekStartDate) return "Duyệt thực đơn"
  const range = `(${formatDate(weekStartDate)} – ${formatDate(weekEndDate)})`
  return weekNumber ? `Duyệt thực đơn tuần ${weekNumber} ${range}` : `Duyệt thực đơn tuần ${range}`
}

function MenuApprovalHeader({ week, pendingCount, totalCount, onPrint, exporting = false, exportableCount = 0, shownCount = 0 }) {
  return (
    <header>
      <PageTitleBar
        icon={<ClipboardCheck size={20} />}
        title={pageTitle(week)}
        actions={
          totalCount > 0 && (
          <span
            title={
              exportableCount === 0
                ? "Chỉ xuất PDF được thực đơn đã duyệt. Hiện chưa có thực đơn nào đã duyệt."
                : exportableCount < shownCount
                  ? `Chỉ xuất ${exportableCount}/${shownCount} thực đơn đã duyệt, kèm chữ ký Ban Giám hiệu (chọn “Lưu dưới dạng PDF” trong hộp thoại in)`
                  : "Xuất các thực đơn đã duyệt ra PDF kèm chữ ký Ban Giám hiệu (chọn “Lưu dưới dạng PDF” trong hộp thoại in)"
            }
          >
          <Button
            variant="outlined"
            color="primary"
            startIcon={<FileDown size={17} />}
            onClick={onPrint}
            disabled={exporting || exportableCount === 0}
          >
            {exporting ? "Đang chuẩn bị PDF…" : "Xuất PDF"}
          </Button>
          </span>
          )
        }
      />
      {totalCount > 0 && (
        <p className={lt.metaLine} style={{ paddingLeft: 48 }}>
          <span>
            <strong>{totalCount}</strong> thực đơn ·{" "}
            {pendingCount > 0 ? (
              <>
                <strong>{pendingCount}</strong> chờ phê duyệt
              </>
            ) : (
              "đã xử lý hết"
            )}
          </span>
        </p>
      )}
    </header>
  )
}

MenuApprovalHeader.propTypes = {
  week: PropTypes.shape({
    weekNumber: PropTypes.number,
    weekStartDate: PropTypes.string,
    weekEndDate: PropTypes.string,
  }).isRequired,
  pendingCount: PropTypes.number.isRequired,
  totalCount: PropTypes.number.isRequired,
  onPrint: PropTypes.func.isRequired,
  exporting: PropTypes.bool,
  exportableCount: PropTypes.number,
  shownCount: PropTypes.number,
}

export default MenuApprovalHeader
