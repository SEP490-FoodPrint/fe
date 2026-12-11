import React from "react"
import PropTypes from "prop-types"
import {
  Box,
  Button,
  IconButton,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Tooltip,
} from "@mui/material"
import { ArrowLeft, Plus, Boxes } from "lucide-react"
import DryStockKindChip from "src/components/DryStockKindChip"
import {
  PageTitleBar,
  Section,
  listToolbarStyles as lt,
} from "src/components/ListToolbar"
import styles from "./WarehouseDetailView.module.scss"
import { daysUntilExpiry, expiryTone, formatLotDate } from "src/utils/lotExpiry"

// Trạng thái lô. BE trả EXPIRED cho lô còn hàng nhưng đã quá hạn dùng (không tính vào tồn khả dụng).
const LOT_STATUS = {
  AVAILABLE: { label: "Khả dụng", tone: "ok" },
  EXPIRED: { label: "Hết hạn", tone: "bad" },
  DEPLETED: { label: "Đã dùng hết", tone: "" },
  BLOCKED: { label: "Chờ kiểm tra", tone: "warn" },
  DISPOSED: { label: "Đã hủy", tone: "" },
}
function lotStatus(lot) {
  if (lot.status === "AVAILABLE") {
    const daysLeft = daysUntilExpiry(lot.expiryDate)
    if (expiryTone(daysLeft) === "near") return { label: `Sắp hết hạn (còn ${daysLeft} ngày)`, tone: "warn" }
  }
  return LOT_STATUS[lot.status] || { label: lot.status || "—", tone: "" }
}

const TONE_CLASS = { ok: lt.statusOk, warn: lt.statusWarn, bad: lt.statusBad }
const statusClass = (tone) => `${lt.status} ${TONE_CLASS[tone] || ""}`

// Mức tồn so với ngưỡng an toàn
function stockLevel(item) {
  const safety = Number(item.safetyStock) || 1
  const current = Number(item.currentStock) || 0
  const pct = Math.round((current / safety) * 100)
  if (pct < 30) return { label: "Báo động — cần nhập gấp", tone: "bad", pct }
  if (pct < 50) return { label: "Dưới 50% — cần nhập", tone: "warn", pct }
  return { label: "Đủ an toàn", tone: "ok", pct }
}

export default function WarehouseDetailView({ item, onBack, onQuickOrder }) {
  if (!item) return null
  const level = stockLevel(item)
  // Xuất kho theo FEFO: lô hết hạn sớm nhất lên đầu, lô không có hạn xuống cuối.
  const lots = [...(item.lots || [])].sort((a, b) => {
    const left = a.expiryDate ? new Date(a.expiryDate).getTime() : Infinity
    const right = b.expiryDate ? new Date(b.expiryDate).getTime() : Infinity
    return left - right
  })

  return (
    <Box className={styles.container}>
      {/* 1. Tiêu đề */}
      <Box>
        <PageTitleBar
          before={
            <Tooltip title="Quay lại danh sách kho">
              <IconButton onClick={onBack} aria-label="Quay lại danh sách kho">
                <ArrowLeft size={20} />
              </IconButton>
            </Tooltip>
          }
          icon={<Boxes size={20} />}
          title={item.name}
          actions={
            onQuickOrder && (
              <Button
                variant="contained"
                disableElevation
                startIcon={<Plus size={16} />}
                onClick={() => onQuickOrder(item)}
              >
                Lập phiếu nhập thêm
              </Button>
            )
          }
        />
        <Box className={lt.metaLine}>
          <DryStockKindChip kind={item.dryStockKind} />
          {item.code && (
            <span>
              Mã <strong>{item.code}</strong>
            </span>
          )}
          {item.category && (
            <span>
              Nhóm <strong>{item.category}</strong>
            </span>
          )}
          {item.supplierName && (
            <span>
              NCC <strong>{item.supplierName}</strong>
            </span>
          )}
        </Box>
      </Box>

      {/* 2. Số liệu tồn kho: một dải chỉ số, không khung lồng nhau */}
      <Box className={styles.statStrip}>
        <Box className={styles.stat}>
          <span className={styles.statLabel}>Tồn kho hiện tại</span>
          <span className={`${styles.statValue} ${styles[`tone_${level.tone}`]}`}>
            {item.currentStock} <small>{item.unit}</small>
          </span>
          <span className={statusClass(level.tone)}>{level.label}</span>
        </Box>
        <Box className={styles.stat}>
          <span className={styles.statLabel}>Ngưỡng an toàn</span>
          <span className={styles.statValue}>
            {item.safetyStock} <small>{item.unit}</small>
          </span>
          <span className={lt.muted}>Đang đạt {level.pct}%</span>
        </Box>
        <Box className={styles.stat}>
          <span className={styles.statLabel}>Sức chứa tối đa</span>
          <span className={styles.statValue}>
            {item.maxCapacity ?? "—"} <small>{item.unit}</small>
          </span>
        </Box>
        <Box className={styles.stat}>
          <span className={styles.statLabel}>Đơn giá tham khảo</span>
          <span className={styles.statValue}>
            {item.unitPrice != null ? item.unitPrice.toLocaleString("vi-VN") : "—"}{" "}
            <small>đ/{item.unit}</small>
          </span>
        </Box>
      </Box>

      {/* 3. Lô hàng trong kho */}
      <Section title={`Lô hàng trong kho (${lots.length})`}>
        {lots.length > 0 ? (
          <Box className={lt.tableWrap}>
            <Table size="small" className={`${lt.dataTable} ${styles.lotTable}`}>
              <TableHead>
                <TableRow>
                  <TableCell>Mã lô</TableCell>
                  <TableCell>Ngày sản xuất</TableCell>
                  <TableCell>Hạn sử dụng</TableCell>
                  <TableCell align="right">Số lượng nhập</TableCell>
                  <TableCell align="right">Tồn khả dụng</TableCell>
                  <TableCell>Mã phiếu giao</TableCell>
                  <TableCell>Trạng thái</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {lots.map((lot) => {
                  const st = lotStatus(lot)
                  return (
                    <TableRow key={lot.id} hover>
                      <TableCell className={lt.strong}>{lot.lotCode}</TableCell>
                      <TableCell>{formatLotDate(lot.manufactureDate)}</TableCell>
                      <TableCell>{formatLotDate(lot.expiryDate)}</TableCell>
                      <TableCell align="right" className={lt.num}>
                        {lot.receivedQuantity} <span className={lt.muted}>{item.unit}</span>
                      </TableCell>
                      <TableCell
                        align="right"
                        className={`${lt.num} ${lot.availableQuantity > 0 ? lt.strong : lt.muted}`}
                      >
                        {lot.availableQuantity} <span className={lt.muted}>{item.unit}</span>
                      </TableCell>
                      <TableCell className={lot.deliveryNo ? "" : lt.muted}>
                        {lot.deliveryNo || "—"}
                      </TableCell>
                      <TableCell>
                        <span className={statusClass(st.tone)}>{st.label}</span>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Box>
        ) : (
          <Box className={styles.empty}>
            Chưa có lô hàng nào của mặt hàng này trong kho. Lập phiếu nhập để bổ sung tồn kho.
          </Box>
        )}
      </Section>
    </Box>
  )
}

WarehouseDetailView.propTypes = {
  item: PropTypes.object,
  onBack: PropTypes.func.isRequired,
  onQuickOrder: PropTypes.func,
}
