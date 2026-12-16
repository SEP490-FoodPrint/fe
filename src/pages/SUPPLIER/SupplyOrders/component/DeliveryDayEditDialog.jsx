import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { useNavigate } from "react-router-dom"
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material"
import ROUTER from "src/router/ROUTER"
import notice from "src/components/Notice"
import styles from "./DeliveryDayEditDialog.module.scss"
import {
  evaluateSourceFacilityOption,
  extractApprovedSourceIdSet,
} from "src/utils/sourceFacilityFilter"
import SupplyWeekService, {
  dayLabel,
  errorMessage,
  normalizePhone,
  validateTransport,
} from "src/services/SupplyWeekService"

/**
 * NCC sửa chuyến của một ngày trong yêu cầu Đợt 1 theo tuần (BE specs/weekly-delivery-day-edit):
 * cơ sở cung ứng từng nguyên liệu, biển số, tài xế, SĐT. Sửa được tới khi trường xác nhận xe đến.
 * Chuyến đang giao mà đổi nguồn hoặc biển số thì hệ thống ghi bản khai báo lại.
 */
export default function DeliveryDayEditDialog({ open, week, day, facilities, onClose, onUpdated }) {
  const navigate = useNavigate()
  const delivery = day?.delivery
  const [plate, setPlate] = useState("")
  const [driverName, setDriverName] = useState("")
  const [driverPhone, setDriverPhone] = useState("")
  const [sources, setSources] = useState({})
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !delivery) return
    setPlate(delivery.vehiclePlate || "")
    setDriverName(delivery.driverName || "")
    setDriverPhone(delivery.driverPhone || "")
    setSources(Object.fromEntries((delivery.sources || []).map(row => [row.ingredientEntryId, row.sourceFacilityId || ""])))
    setErrors({})
  }, [open, delivery])

  if (!day || !delivery) return null

  const nameOf = entryId => day.items.find(item => item.ingredientEntryId === entryId)?.name || "Nguyên liệu"
  const inTransit = delivery.status === "IN_TRANSIT"

  const handleSave = async () => {
    const found = validateTransport({ plate, driverName, driverPhone })
    setErrors(found)
    if (Object.keys(found).length) return
    const name = driverName.trim().replace(/\s+/g, " ")
    const phone = normalizePhone(driverPhone)
    const changedSources = (delivery.sources || [])
      .filter(row => sources[row.ingredientEntryId] && sources[row.ingredientEntryId] !== row.sourceFacilityId)
      .map(row => ({ ingredientEntryId: row.ingredientEntryId, sourceFacilityId: sources[row.ingredientEntryId] }))
    const body = {
      ...(plate.trim() !== (delivery.vehiclePlate || "") ? { vehiclePlate: plate.trim() } : {}),
      ...(name !== (delivery.driverName || "") ? { driverName: name } : {}),
      ...(phone !== (delivery.driverPhone || "") ? { driverPhone: phone } : {}),
      ...(changedSources.length ? { sources: changedSources } : {}),
    }
    if (!Object.keys(body).length) {
      notice({ msg: "Chưa có thông tin nào thay đổi.", isSuccess: false })
      return
    }
    setSaving(true)
    try {
      const updated = await SupplyWeekService.updateDelivery(week.id, delivery.id, body)
      notice({ msg: `Đã cập nhật chuyến ${dayLabel(day.date)}.`, isSuccess: true })
      onUpdated(updated)
      onClose()
    } catch (error) {
      notice({ msg: errorMessage(error, "Không cập nhật được chuyến."), isSuccess: false })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle className={styles.title}>
        Sửa chuyến {dayLabel(day.date)} · {delivery.deliveryNo}
      </DialogTitle>
      <DialogContent dividers>
        <Alert severity={inTransit ? "warning" : "info"} className={styles.notice}>
          {inTransit
            ? "Chuyến đang giao đã niêm phong khai báo. Mọi thay đổi (cơ sở, lô hàng, số lượng, hạn dùng, xe, tài xế) phải gửi điều chỉnh để Quản trị NCC duyệt và tạo bằng chứng phiên bản mới."
            : "Chỉ thay đổi chuyến của ngày này, các ngày khác trong tuần giữ nguyên."}
        </Alert>

        <Typography variant="subtitle2" className={styles.sectionTitle}>
          Cơ sở cung ứng
        </Typography>
        {(delivery.sources || []).map(row => {
          const weekItem = (week.items || []).find(
            it => it.ingredientEntryId === row.ingredientEntryId,
          )
          const approvedSet = extractApprovedSourceIdSet(weekItem)
          return (
            <TextField
              key={row.ingredientEntryId}
              select
              size="small"
              fullWidth
              label={nameOf(row.ingredientEntryId)}
              value={sources[row.ingredientEntryId] || ""}
              onChange={e => setSources(prev => ({ ...prev, [row.ingredientEntryId]: e.target.value }))}
              className={styles.sourceField}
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
          )
        })}

        <Typography variant="subtitle2" className={styles.sectionTitleSpaced}>
          Thông tin vận chuyển
        </Typography>
        <Box className={styles.transportGrid}>
          <TextField
            size="small"
            required
            label="Biển số xe giao hàng"
            value={plate}
            onChange={e => {
              setPlate(e.target.value)
              setErrors(prev => ({ ...prev, plate: undefined }))
            }}
            error={Boolean(errors.plate)}
            helperText={errors.plate || " "}
            slotProps={{ htmlInput: { maxLength: 40 } }}
          />
          <TextField
            size="small"
            required
            label="Tên tài xế"
            value={driverName}
            onChange={e => {
              setDriverName(e.target.value)
              setErrors(prev => ({ ...prev, driverName: undefined }))
            }}
            error={Boolean(errors.driverName)}
            helperText={errors.driverName || " "}
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <TextField
            size="small"
            required
            label="Số điện thoại tài xế"
            placeholder="0912345678"
            value={driverPhone}
            onChange={e => {
              setDriverPhone(e.target.value)
              setErrors(prev => ({ ...prev, driverPhone: undefined }))
            }}
            error={Boolean(errors.driverPhone)}
            helperText={errors.driverPhone || " "}
            slotProps={{ htmlInput: { maxLength: 20, inputMode: "tel" } }}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Hủy
        </Button>
        {inTransit ? (
          <Button
            variant="contained"
            onClick={() => {
              onClose()
              navigate(`${ROUTER.SUPPLIER_DELIVERIES}/${encodeURIComponent(delivery.id)}?correct=1`)
            }}
          >
            Mở form điều chỉnh khai báo
          </Button>
        ) : (
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? "Đang lưu..." : "Lưu thay đổi"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}

DeliveryDayEditDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  week: PropTypes.object.isRequired,
  day: PropTypes.object,
  facilities: PropTypes.array.isRequired,
  onClose: PropTypes.func.isRequired,
  onUpdated: PropTypes.func.isRequired,
}
