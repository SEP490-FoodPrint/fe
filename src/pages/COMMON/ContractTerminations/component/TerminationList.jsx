import React from "react"
import PropTypes from "prop-types"
import { Alert, Button, Chip, Skeleton } from "@mui/material"
import { FileX2 } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { FilterPills, PageTitleBar, listToolbarStyles as lt } from "src/components/ListToolbar"
import {
  SIDE_LABELS,
  STATUS_FILTERS,
  dayText,
  statusMeta,
} from "src/lib/contractTermination"
import styles from "./TerminationList.module.scss"

function TerminationList({
  side,
  basePath,
  rows,
  loading,
  error,
  status,
  onStatusChange,
  onRetry,
}) {
  const navigate = useNavigate()
  const partnerLabel = side === "SCHOOL" ? "Nhà cung cấp" : "Trường"

  return (
    <div className={styles.page}>
      <PageTitleBar icon={<FileX2 size={20} />} title="Chấm dứt hợp đồng" />
      <p className={styles.intro}>
        {side === "SCHOOL"
          ? "Các yêu cầu chấm dứt hợp đồng giữa trường và nhà cung cấp. Mở từng yêu cầu để xem đơn còn phải giao và chọn nguyên liệu thay thế."
          : "Các yêu cầu chấm dứt hợp đồng giữa bạn và các trường. Mở từng yêu cầu để xem đơn còn phải giao."}
      </p>
      <FilterPills
        ariaLabel="Lọc theo trạng thái"
        value={status}
        onChange={onStatusChange}
        items={STATUS_FILTERS}
      />
      {error && (
        <Alert
          severity="error"
          action={<Button onClick={onRetry}>Thử lại</Button>}
        >
          {error}
        </Alert>
      )}
      <div className={styles.tableWrap}>
        <table className={`${styles.table} ${lt.cardTable}`}>
          <thead>
            <tr>
              <th>{partnerLabel}</th>
              <th>Hợp đồng</th>
              <th>Bên đề nghị</th>
              <th>Ngày gửi</th>
              <th>Ngày cuối của hợp đồng</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {loading &&
              [0, 1, 2].map(key => (
                <tr key={key}>
                  <td colSpan={6}>
                    <Skeleton height={28} />
                  </td>
                </tr>
              ))}
            {!loading &&
              rows.map(row => {
                const meta = statusMeta(row)
                return (
                  <tr
                    key={row.id}
                    className={styles.row}
                    tabIndex={0}
                    onClick={() => navigate(`${basePath}/${row.id}`)}
                    onKeyDown={event => {
                      if (event.key === "Enter")
                        navigate(`${basePath}/${row.id}`)
                    }}
                  >
                    <td className={styles.partner}>
                      {side === "SCHOOL"
                        ? row.contract.supplier?.name
                        : row.contract.school?.name}
                    </td>
                    <td data-label="Hợp đồng">{row.contract.number || "Chưa có số"}</td>
                    <td data-label="Bên đề nghị">
                      {SIDE_LABELS[row.initiatedBy]}
                      {row.urgent ? " (chấm dứt khẩn)" : " (hủy liên kết)"}
                    </td>
                    <td data-label="Ngày gửi">{dayText(row.requestedAt)}</td>
                    <td data-label="Ngày cuối của hợp đồng">{dayText(row.effectiveOn)}</td>
                    <td data-label="Trạng thái">
                      <Chip
                        size="small"
                        label={meta.label}
                        color={meta.tone}
                        variant="outlined"
                      />
                    </td>
                  </tr>
                )
              })}
            {!loading && !rows.length && !error && (
              <tr>
                <td colSpan={6} className={styles.empty}>
                  Chưa có yêu cầu chấm dứt hợp đồng nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

TerminationList.propTypes = {
  side: PropTypes.oneOf(["SCHOOL", "SUPPLIER"]).isRequired,
  basePath: PropTypes.string.isRequired,
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  loading: PropTypes.bool,
  error: PropTypes.string,
  status: PropTypes.string,
  onStatusChange: PropTypes.func.isRequired,
  onRetry: PropTypes.func.isRequired,
}

export default TerminationList
