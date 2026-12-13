import React, { useCallback, useEffect, useState } from "react"
import PropTypes from "prop-types"
<<<<<<< HEAD
import { useNavigate } from "react-router-dom"
=======
import { Link } from "react-router-dom"
>>>>>>> e2ac99a (feat: update food safety incident v2)
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material"
import ROUTER from "src/router/ROUTER"
import notice from "src/components/Notice"
import ROUTER from "src/router/ROUTER"
import SupplierDeliveryService from "src/services/SupplierDeliveryService"
import {
  evaluateSourceFacilityOption,
  extractApprovedSourceIdSet,
  isItemMissingApprovedSources,
} from "src/utils/sourceFacilityFilter"
import SupplyWeekService, {
  WEEK_STATUS_TONE,
  dayLabel,
  errorMessage,
  formatDMY,
  formatPhone,
  formatQty,
  normalizePhone,
  validateTransport,
} from "src/services/SupplyWeekService"
import DeliveryDayEditDialog from "./DeliveryDayEditDialog"

const cardSx = { p: 2, mb: 1.5, borderRadius: 3, border: "1px solid #e2e8f0" }
const headCellSx = { fontWeight: 700, bgcolor: "#f8fafc", whiteSpace: "nowrap" }

/**
 * Một yêu cầu Đợt 1 theo tuần: NCC chọn cơ sở cung ứng từng nguyên liệu, nhập biển số xe, tên và số điện thoại
 * tài xế rồi tiếp nhận cả tuần.
 * Số lượng do trường đặt theo thực đơn từng ngày, NCC không sửa. Đồ tươi hạn dùng là ngày giao.
 */
function WeekCard({ week, facilities, onUpdated }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(week.status === "WAITING_SUPPLIER")
  const [plate, setPlate] = useState(week.vehiclePlate || "")
  const [driverName, setDriverName] = useState(week.driverName || "")
  const [driverPhone, setDriverPhone] = useState(week.driverPhone || "")
  const [transportErrors, setTransportErrors] = useState({})
  const [sources, setSources] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [editingDate, setEditingDate] = useState(null)

  useEffect(() => {
    setPlate(week.vehiclePlate || "")
    setDriverName(week.driverName || "")
    setDriverPhone(week.driverPhone || "")
    setTransportErrors({})
    setSources(
      Object.fromEntries(
        week.items
          .filter(item => item.sourceFacilityId)
          .map(item => [item.ingredientEntryId, item.sourceFacilityId]),
      ),
    )
  }, [week])

  const pendingDays = week.days.filter(day => day.status === "SENT")
  const pendingEntries = new Set(pendingDays.flatMap(day => day.items.map(item => item.ingredientEntryId)))
  const needsAccept = pendingDays.length > 0
  const hasMissingApprovedSources =
    Boolean(week.missingApprovedSources) ||
    (week.items || []).some(item => isItemMissingApprovedSources(item))
  const dates = week.days.map(day => day.date)
  const quantityOf = (date, entryId) =>
    week.days.find(day => day.date === date)?.items.find(item => item.ingredientEntryId === entryId)?.quantity

  const handleAccept = async () => {
    const errors = validateTransport({ plate, driverName, driverPhone })
    setTransportErrors(errors)
    if (Object.keys(errors).length) {
      notice({ msg: "Kiểm tra lại thông tin vận chuyển.", isSuccess: false })
      return
    }
    const missing = week.items.filter(item => pendingEntries.has(item.ingredientEntryId) && !sources[item.ingredientEntryId])
    if (missing.length) {
      notice({ msg: `Chọn cơ sở cung ứng cho: ${missing.map(item => item.name).join(", ")}`, isSuccess: false })
      return
    }
    setSubmitting(true)
    try {
      const updated = await SupplyWeekService.accept(week.id, {
        vehiclePlate: plate.trim(),
        driverName: driverName.trim().replace(/\s+/g, " "),
        driverPhone: normalizePhone(driverPhone),
        sources: week.items
          .filter(item => pendingEntries.has(item.ingredientEntryId))
          .map(item => ({ ingredientEntryId: item.ingredientEntryId, sourceFacilityId: sources[item.ingredientEntryId] })),
      })
      notice({ msg: `Đã tiếp nhận ${week.code}. Phiếu giao từng ngày tự chuyển "đang giao" vào ngày giao.`, isSuccess: true })
      onUpdated(updated)
    } catch (error) {
      notice({ msg: errorMessage(error, "Không tiếp nhận được yêu cầu tuần."), isSuccess: false })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Paper elevation={0} sx={cardSx}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          {week.code} · {week.school?.name}
        </Typography>
        <Chip size="small" color={WEEK_STATUS_TONE[week.status] || "default"} label={week.statusLabel} />
        <Typography variant="body2" sx={{ color: "#475569" }}>
          Tuần {formatDMY(week.weekStart)} – {formatDMY(week.weekEnd)}
        </Typography>
        {needsAccept && week.acceptedAt && (
          <Chip size="small" color="warning" variant="outlined" label={`${pendingDays.length} ngày trường vừa sửa, cần tiếp nhận lại`} />
        )}
        <Box sx={{ flex: 1 }} />
        <Button size="small" onClick={() => setOpen(value => !value)}>
          {open ? "Thu gọn" : "Xem chi tiết"}
        </Button>
      </Box>

      <Collapse in={open}>
        {hasMissingApprovedSources && (
          <Alert
            severity="warning"
            sx={{ mt: 1.5 }}
            action={
              <Button
                component={Link}
                to={ROUTER.SUPPLIER_CONTRACT_SOURCE_REQUESTS}
                size="small"
                color="inherit"
              >
                Đề xuất nguồn cung
              </Button>
            }
          >
            <strong>Hợp đồng có nguyên liệu chưa đăng ký nguồn cung — chưa thể cung ứng.</strong>{" "}
            Các nguyên liệu chưa có nguồn cung được nhà trường duyệt sẽ bị chặn khi tiếp nhận yêu cầu tuần.
          </Alert>
        )}
        {week.note && (
          <Alert severity="info" sx={{ mt: 1.5 }}>
            Ghi chú của trường: {week.note}
          </Alert>
        )}

        <TableContainer sx={{ mt: 1.5 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={headCellSx}>Ngày giao</TableCell>
                <TableCell sx={headCellSx}>Hạn giao</TableCell>
                <TableCell sx={headCellSx}>Trạng thái</TableCell>
                <TableCell sx={headCellSx}>Phiếu giao</TableCell>
                <TableCell sx={headCellSx}>Xe · tài xế</TableCell>
                <TableCell sx={headCellSx} />
              </TableRow>
            </TableHead>
            <TableBody>
              {week.days.map(day => (
                <TableRow key={day.date}>
                  <TableCell>{dayLabel(day.date)}</TableCell>
                  <TableCell>{day.deliveryTime}</TableCell>
                  <TableCell>
                    {day.delivery?.status === "REJECTED" ? (
                      <Chip size="small" color="error" label={day.statusLabel} />
                    ) : (
                      day.statusLabel
                    )}
                  </TableCell>
                  <TableCell>{day.delivery?.deliveryNo || "—"}</TableCell>
                  <TableCell>
                    {day.delivery?.vehiclePlate
                      ? `${day.delivery.vehiclePlate}${day.delivery.driverName ? ` · ${day.delivery.driverName}` : ""}${
                          day.delivery.driverPhone ? ` · ${formatPhone(day.delivery.driverPhone)}` : ""
                        }`
                      : "—"}
                  </TableCell>
                  <TableCell align="right">
                    {day.delivery?.supplierEditable ? (
                      <Button size="small" variant="outlined" onClick={() => setEditingDate(day.date)}>
                        Sửa chuyến
                      </Button>
                    ) : day.delivery?.canRedeliver ? (
                      <Button
                        size="small"
                        variant="contained"
                        color="error"
                        onClick={() =>
                          navigate(
                            `${ROUTER.SUPPLIER_ORDERS}/${encodeURIComponent(day.requestId)}?replacesDeliveryId=${encodeURIComponent(day.delivery.id)}`,
                          )
                        }
                      >
                        Giao lại
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        <TableContainer sx={{ mt: 2 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={headCellSx}>Nguyên liệu</TableCell>
                <TableCell sx={headCellSx}>ĐVT</TableCell>
                {dates.map(date => (
                  <TableCell key={date} sx={headCellSx} align="right">
                    {dayLabel(date)}
                  </TableCell>
                ))}
                <TableCell sx={headCellSx} align="right">
                  Cả tuần
                </TableCell>
                <TableCell sx={{ ...headCellSx, minWidth: 220 }}>Cơ sở cung ứng</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {week.items.map(item => {
                const editable = needsAccept && pendingEntries.has(item.ingredientEntryId)
                const approvedSet = extractApprovedSourceIdSet(item)
                const itemMissing = isItemMissingApprovedSources(item)
                return (
                  <TableRow key={item.ingredientEntryId}>
                    <TableCell>
                      <div>{item.name}</div>
                      {itemMissing && (
                        <Chip
                          size="small"
                          color="warning"
                          variant="outlined"
                          label="Chưa đăng ký nguồn cung"
                          sx={{ mt: 0.5 }}
                        />
                      )}
                    </TableCell>
                    <TableCell>{item.unit}</TableCell>
                    {dates.map(date => {
                      const quantity = quantityOf(date, item.ingredientEntryId)
                      return (
                        <TableCell key={date} align="right">
                          {quantity ? formatQty(quantity) : "—"}
                        </TableCell>
                      )
                    })}
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      {formatQty(item.total)}
                    </TableCell>
                    <TableCell>
                      {editable ? (
                        <TextField
                          select
                          size="small"
                          fullWidth
                          error={itemMissing}
                          helperText={
                            itemMissing
                              ? "Hợp đồng chưa duyệt nguồn cung cho nguyên liệu này"
                              : ""
                          }
                          value={sources[item.ingredientEntryId] || ""}
                          onChange={e => setSources(prev => ({ ...prev, [item.ingredientEntryId]: e.target.value }))}
                        >
                          {facilities.map(facility => {
                            const status = evaluateSourceFacilityOption(facility, approvedSet)
                            return (
                              <MenuItem
                                key={facility.id}
                                value={facility.id}
                                disabled={status.disabled}
                              >
                                <Tooltip title={status.reason || ""} placement="left" arrow>
                                  <span style={{ width: "100%", display: "inline-block" }}>
                                    {status.label}
                                  </span>
                                </Tooltip>
                              </MenuItem>
                            )
                          })}
                        </TextField>
                      ) : (
                        item.sourceFacilityName || "—"
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </TableContainer>

        {needsAccept ? (
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              Thông tin vận chuyển
            </Typography>
            <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start", flexWrap: "wrap" }}>
              <TextField
                size="small"
                required
                label="Biển số xe giao hàng"
                value={plate}
                onChange={e => {
                  setPlate(e.target.value)
                  setTransportErrors(prev => ({ ...prev, plate: undefined }))
                }}
                error={Boolean(transportErrors.plate)}
                helperText={transportErrors.plate || " "}
                inputProps={{ maxLength: 40 }}
              />
              <TextField
                size="small"
                required
                label="Tên tài xế"
                value={driverName}
                onChange={e => {
                  setDriverName(e.target.value)
                  setTransportErrors(prev => ({ ...prev, driverName: undefined }))
                }}
                error={Boolean(transportErrors.driverName)}
                helperText={transportErrors.driverName || " "}
                inputProps={{ maxLength: 100 }}
              />
              <TextField
                size="small"
                required
                label="Số điện thoại tài xế"
                placeholder="0912345678"
                value={driverPhone}
                onChange={e => {
                  setDriverPhone(e.target.value)
                  setTransportErrors(prev => ({ ...prev, driverPhone: undefined }))
                }}
                error={Boolean(transportErrors.driverPhone)}
                helperText={transportErrors.driverPhone || " "}
                inputProps={{ maxLength: 20, inputMode: "tel" }}
              />
            </Box>
            <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
              <Typography variant="body2" sx={{ color: "#64748b", flex: 1, minWidth: 220 }}>
                Số lượng theo thực đơn từng ngày của trường. Hạn dùng đồ tươi là ngày giao. Trường xem được thông tin
                tài xế.
              </Typography>
              <Button variant="contained" disabled={submitting} onClick={handleAccept}>
                {submitting ? "Đang tiếp nhận..." : week.acceptedAt ? "Tiếp nhận lại" : "Tiếp nhận cả tuần"}
              </Button>
            </Box>
          </Box>
        ) : (
          week.vehiclePlate && (
            <Typography variant="body2" sx={{ mt: 2, color: "#475569" }}>
              Biển số xe: <strong>{week.vehiclePlate}</strong>
              {week.driverName ? (
                <>
                  {" · Tài xế: "}
                  <strong>{week.driverName}</strong>
                </>
              ) : null}
              {week.driverPhone ? ` · ${formatPhone(week.driverPhone)}` : ""}
              {week.acceptedByName ? ` · Tiếp nhận bởi ${week.acceptedByName}` : ""}
            </Typography>
          )
        )}
      </Collapse>
      <DeliveryDayEditDialog
        open={Boolean(editingDate)}
        week={week}
        day={week.days.find(day => day.date === editingDate) || null}
        facilities={facilities}
        onClose={() => setEditingDate(null)}
        onUpdated={onUpdated}
      />
    </Paper>
  )
}

WeekCard.propTypes = {
  week: PropTypes.object.isRequired,
  facilities: PropTypes.array.isRequired,
  onUpdated: PropTypes.func.isRequired,
}

/** Mục "Đợt 1 theo tuần" của cổng NCC (BE specs/weekly-batch1-order). */
export default function WeeklyOrdersPanel({ reloadTick = 0 }) {
  const [weeks, setWeeks] = useState([])
  const [facilities, setFacilities] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [list, facilityResult] = await Promise.all([
        SupplyWeekService.list(),
        SupplierDeliveryService.listSourceFacilityOptions({ limit: 100 }).catch(() => ({ items: [] })),
      ])
      setWeeks(list.filter(week => week.status !== "COMPLETED"))
      setFacilities(Array.isArray(facilityResult?.items) ? facilityResult.items : [])
    } catch (err) {
      setError(errorMessage(err, "Không tải được yêu cầu Đợt 1 theo tuần."))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load, reloadTick])

  if (loading && !weeks.length)
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
        <CircularProgress size={24} />
      </Box>
    )
  if (error) return <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>
  if (!weeks.length) return null

  return (
    <Box sx={{ mb: 3 }}>
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
        Đợt 1 theo tuần
      </Typography>
      {weeks.map(week => (
        <WeekCard
          key={week.id}
          week={week}
          facilities={facilities}
          onUpdated={updated => setWeeks(prev => prev.map(row => (row.id === updated.id ? updated : row)))}
        />
      ))}
    </Box>
  )
}

WeeklyOrdersPanel.propTypes = {
  reloadTick: PropTypes.number,
}
