import React from "react"
import PropTypes from "prop-types"
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Typography,
  Tooltip,
  Box,
  Button,
} from "@mui/material"
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ShieldCheck,
  Stethoscope,
  HeartHandshake,
  Utensils,
  Eye,
  PlusCircle,
  RotateCcw,
  ClipboardCheck,
} from "lucide-react"
import styles from "./DeliveryTable.module.scss"
import { hasSampleStep, sampleTopUpKey } from "./sampleTopUp"

// Nhãn tiếng Việt cho mọi trạng thái phiếu/chuyến giao (không hiện mã tiếng Anh)
const STATUS_VI = {
  DRAFT: "Chờ NCC xác nhận",
  SENT: "Chờ NCC xác nhận",
  PENDING: "Chờ NCC xác nhận",
  CREATED: "Chờ NCC xác nhận",
  ACCEPTED: "NCC đã xác nhận",
  CONFIRMED: "NCC đã xác nhận",
  IN_PROGRESS: "NCC đã xác nhận",
  PREPARING: "NCC đang chuẩn bị",
  IN_TRANSIT: "Đang giao",
  ARRIVED: "Đã tới trường",
  INSPECTING: "Đang kiểm tra",
  PENDING_APPROVAL: "Đang kiểm tra",
  APPROVED: "Đã duyệt",
  RECEIVED: "Đã nhận hàng",
  COMPLETED: "Đã hoàn tất",
  REJECTED: "Bị từ chối",
  CANCELLED: "Đã hủy",
  CANCELLED_MEAL: "Đã hủy bữa",
}


// Helper format ngày theo chuẩn Việt Nam DD/MM/YYYY
const formatDateVN = (dateInput) => {
  if (!dateInput) return "";
  const str = String(dateInput).trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return str;
};

export default function DeliveryTable({
  deliveries = [],
  onViewDetail,
  onAddBatch2,
  onConfirmSample,
  cookingMode = null,
  sampleTopUpByDate = {},
}) {
  // Render badge trạng thái 4 bên
  const renderApprovalMatrix = approvals => {
    if (!approvals) return null
    const roles = [
      { key: "ingredientManagement", label: "Ban QL NL", icon: <ShieldCheck size={14} /> },
      { key: "healthOfficer", label: "Y tế", icon: <Stethoscope size={14} /> },
      { key: "parentsCommittee", label: "Phụ huynh", icon: <HeartHandshake size={14} /> },
      { key: "kitchenStaff", label: "Bên Bếp", icon: <Utensils size={14} /> },
    ]

    return (
      <Box className={styles.approvalMatrix}>
        {roles.map(r => {
          const app = approvals[r.key]
          let statusClass = styles.pendingDot
          let tooltipText = `${r.label}: Đang chờ kiểm tra`

          if (app?.approved === true) {
            statusClass = styles.approvedDot
            tooltipText = `${r.label}: Đã duyệt (${app.name || "Đạt"})`
          } else if (app?.approved === false) {
            statusClass = styles.rejectedDot
            tooltipText = `${r.label}: TỪ CHỐI (${app.name || "Không đạt"})`
          }

          return (
            <Tooltip key={r.key} title={tooltipText} arrow>
              <Box className={`${styles.roleIconBadge} ${statusClass}`}>
                {r.icon}
              </Box>
            </Tooltip>
          )
        })}
      </Box>
    )
  }

  // Đếm số bên từ chối trong hội đồng nghiệm thu 4 bên
  const getRejectCount = approvals => {
    if (!approvals) return 0
    return Object.values(approvals).filter(a => a?.approved === false).length
  }

  const getStatusBadge = item => {
    const rejectCount = getRejectCount(item.approvals)

    // Quy tắc nghiệm thu: >= 2 bên từ chối -> Hủy luôn
    if (item.status === "CANCELLED" || item.cancellationNotice) {
      return (
        <Chip
          icon={<AlertTriangle size={14} />}
          label={item.cancellationNotice ? "Đã hủy đơn" : "Đã hủy"}
          size="small"
          className={styles.statusCancelled}
        />
      )
    }

    if (item.status === "REJECTED") {
      const count = item.redeliveryRequiredCount ?? 1
      return (
        <Chip
          icon={<RotateCcw size={14} />}
          label={`Bị từ chối (lần ${count})`}
          size="small"
          className={styles.statusRedeliver}
        />
      )
    }

    switch (item.status) {
      case "RECEIVED":
        return (
          <Chip
            icon={<CheckCircle2 size={14} />}
            label="Đã nhận hàng & Vào bếp"
            size="small"
            className={styles.statusSuccess}
          />
        )
      case "APPROVED":
      case "COMPLETED":
        return (
          <Chip
            icon={<CheckCircle2 size={14} />}
            label="Đã duyệt & Bàn giao bếp"
            size="small"
            className={styles.statusSuccess}
          />
        )
      case "ARRIVED":
        return (
          <Chip
            icon={<Clock size={14} />}
            label="Đã đến cổng - Chờ kiểm tra"
            size="small"
            className={styles.statusWarning}
          />
        )
      case "PENDING_APPROVAL":
      case "INSPECTING":
        return (
          <Chip
            icon={<Clock size={14} />}
            label="Đang kiểm tra 4 bên"
            size="small"
            className={styles.statusWarning}
          />
        )
      case "IN_TRANSIT":
        return (
          <Chip
            icon={<Clock size={14} />}
            label="NCC đang vận chuyển"
            size="small"
            className={styles.statusConfirmed}
          />
        )
      // NCC đã tiếp nhận đơn (đơn IN_PROGRESS/ACCEPTED, phiếu giao chưa xuất): không còn là "chờ xác nhận"
      case "IN_PROGRESS":
      case "in_progress":
      case "ACCEPTED":
        return (
          <Chip
            icon={<CheckCircle2 size={14} />}
            label="NCC đã xác nhận"
            size="small"
            className={styles.statusConfirmed}
          />
        )
      case "PENDING":
      case "SENT":
      case "DRAFT":
        return (
          <Chip
            icon={<Clock size={14} />}
            label="Chờ NCC xác nhận"
            size="small"
            className={styles.statusConfirmed}
          />
        )
      case "CONFIRMED":
      case "CREATED":
        return (
          <Chip
            icon={<Clock size={14} />}
            label={item.statusLabel || "NCC chuẩn bị giao"}
            size="small"
            className={styles.statusConfirmed}
          />
        )
      default: {
        const raw = String(item.statusLabel || item.status || "").toUpperCase()
        if (
          raw === "SENT" ||
          raw === "PENDING" ||
          raw === "CREATED" ||
          raw === "DRAFT"
        ) {
          return (
            <Chip
              icon={<Clock size={14} />}
              label="Chờ NCC xác nhận"
              size="small"
              className={styles.statusConfirmed}
            />
          )
        }
        return (
          <Chip
            label={
              item.statusLabel ||
              STATUS_VI[String(item.status || "").toUpperCase()] ||
              "Chưa rõ trạng thái"
            }
            size="small"
          />
        )
      }
    }
  }

  return (
    <TableContainer component={Paper} className={styles.tableCard} elevation={0}>
      <Table className={styles.deliveryTable} size="small">
        <TableHead>
          <TableRow className={styles.headerRow}>
            <TableCell>Mã nhập hàng</TableCell>
            <TableCell>Đợt giao &amp; Ngày giao</TableCell>
            <TableCell>Trạng thái</TableCell>
            <TableCell align="center">Thao tác</TableCell>
          </TableRow>
        </TableHead>

        <TableBody>
          {deliveries.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} align="center" className={styles.emptyCell}>
                <Typography variant="body2" color="text.secondary">
                  Không tìm thấy phiếu giao nhận nào phù hợp với bộ lọc.
                </Typography>
              </TableCell>
            </TableRow>
          ) : (
            deliveries.map(item => {
              const isBatch1 = item.batchType === "BATCH_1"
              // Kiểm tra ngày này đã có Đợt 2 chưa
              const hasBatch2ForDate = deliveries.some(
                d => d.deliveryDate === item.deliveryDate && d.batchType === "BATCH_2"
              )
              // Đợt 1 "đi tong" (bị hủy do >= 2 bên từ chối hoặc đang bị yêu cầu giao lại)
              const isBatch1Failed =
                item.status === "CANCELLED" ||
                item.status === "REJECTED"

              const canAddBatch2 = isBatch1 && !hasBatch2ForDate && !isBatch1Failed
              // TASK-10 v8 (V10) + TASK-24: trường nấu riêng cần kho xác nhận lượng bổ sung lưu mẫu ở Đợt 2,
              // và ở Đợt 1 khi đơn có món bữa trước Đợt 2.
              // UC 23: chỉ hiện khi còn chuyến chờ kho duyệt (đã khai báo lô / chờ kho duyệt).
              const sampleStep = hasSampleStep(item, cookingMode)
              // BUG-2 3.Q: món không cần bổ sung lưu mẫu được hệ thống tự duyệt, kho không cần xác nhận.
              const noSampleTopUp =
                sampleStep && sampleTopUpByDate[sampleTopUpKey(item)] === "NOT_REQUIRED"
              const canConfirmSample =
                sampleStep && !noSampleTopUp && Boolean(item.awaitingWarehouse)

              return (
                <TableRow
                  key={item.id}
                  hover
                  className={styles.tableRow}
                  onClick={() => onViewDetail && onViewDetail(item)}
                >
                  {/* Mã nhập hàng */}
                  <TableCell>
                    <Typography variant="subtitle2" className={styles.deliveryNo}>
                      {item.deliveryNo}
                    </Typography>
                    {Array.isArray(item.suppliers) && item.suppliers.length > 1 && (
                      <Typography variant="caption" sx={{ color: "#64748b", display: "block", fontSize: "0.725rem", mt: 0.25 }}>
                        Gồm {item.suppliers.length} NCC
                      </Typography>
                    )}
                  </TableCell>

                  {/* Đợt giao & Thời gian */}
                  <TableCell>
                    <Box className={styles.batchWrap}>
                      <Chip
                        label={isBatch1 ? "Đợt 1 (≈50% suất)" : "Đợt 2 (Sĩ số)"}
                        size="small"
                        className={isBatch1 ? styles.batch1Chip : styles.batch2Chip}
                      />
                      <Typography variant="caption" className={styles.timeText}>
                        {formatDateVN(item.deliveryDate)}
                      </Typography>
                    </Box>
                  </TableCell>

                  {/* Trạng thái */}
                  <TableCell>
                    {getStatusBadge(item)}
                  </TableCell>

                  {/* Thao tác */}
                  <TableCell align="center" onClick={e => e.stopPropagation()}>
                    <Box className={styles.actionCellWrap}>
                      <Button
                        variant="text"
                        size="small"
                        startIcon={<Eye size={15} />}
                        onClick={() => onViewDetail && onViewDetail(item)}
                        className={styles.viewBtn}
                      >
                        Chi tiết
                      </Button>

                      {/* Nút Tạo Đợt 2 nếu phiếu này là Đợt 1, ngày đó chưa có Đợt 2, và Đợt 1 không bị hủy/từ chối */}
                      {canAddBatch2 && (
                        <Button
                          variant="contained"
                          size="small"
                          startIcon={<PlusCircle size={14} />}
                          onClick={() => onAddBatch2 && onAddBatch2(item)}
                          className={styles.addBatch2Btn}
                        >
                          Thêm Đợt 2
                        </Button>
                      )}

                      {noSampleTopUp && (
                        <Button
                          variant="outlined"
                          size="small"
                          disabled
                          startIcon={<ClipboardCheck size={14} />}
                          className={styles.addBatch2Btn}
                        >
                          Không cần bổ sung lưu mẫu
                        </Button>
                      )}

                      {canConfirmSample && (
                        <Button
                          variant="outlined"
                          size="small"
                          startIcon={<ClipboardCheck size={14} />}
                          onClick={() => onConfirmSample && onConfirmSample(item)}
                          className={styles.addBatch2Btn}
                        >
                          Xác nhận lưu mẫu
                        </Button>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              )
            })
          )}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

DeliveryTable.propTypes = {
  deliveries: PropTypes.arrayOf(PropTypes.object).isRequired,
  onViewDetail: PropTypes.func,
  onAddBatch2: PropTypes.func,
  onConfirmSample: PropTypes.func,
  cookingMode: PropTypes.string,
  sampleTopUpByDate: PropTypes.objectOf(PropTypes.string),
}
