import React, { useContext, useEffect, useState } from "react"
import PropTypes from "prop-types"
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material"
import notice from "src/components/Notice"
import { StoreContext } from "src/contexts"
import { ROLES } from "src/constants/roles"
import RecordCorrectionService from "src/services/RecordCorrectionService"
import SupplierDeliveryService, { formatSourceFacilityLabel } from "src/services/SupplierDeliveryService"

function toDayInput(value) {
  if (!value) return ""
  return String(value).slice(0, 10)
}

function buildInitialDraft(delivery) {
  return {
    vehiclePlate: delivery?.vehiclePlate || "",
    driverName: delivery?.driverName || "",
    driverPhone: delivery?.driverPhone || "",
    items: (delivery?.items || []).map(item => ({
      deliveryItemId: item.id,
      ingredientName: item.ingredientName,
      unit: item.unit,
      sourceFacilityId: item.sourceFacility?.id || "",
      origSourceFacilityId: item.sourceFacility?.id || "",
      lots: (item.lots || []).map(lot => ({
        lotId: lot.id,
        lotCode: lot.lotCode || "",
        origLotCode: lot.lotCode || "",
        receivedQuantity: lot.receivedQuantity != null ? String(lot.receivedQuantity) : "",
        origReceivedQuantity: lot.receivedQuantity != null ? String(lot.receivedQuantity) : "",
        manufactureDate: toDayInput(lot.manufactureDate),
        origManufactureDate: toDayInput(lot.manufactureDate),
        expiryDate: toDayInput(lot.expiryDate),
        origExpiryDate: toDayInput(lot.expiryDate),
        unit: lot.unit || item.unit || "",
      })),
    })),
    reason: "",
  }
}

export default function DeclarationCorrectionModal({ open, delivery, onClose, onSubmitted }) {
  const { userStore } = useContext(StoreContext) || {}
  const user = userStore?.user
  const isSupplierAdmin =
    user?.role === ROLES.INGREDIENT_SUPPLIER_ADMIN ||
    user?.permissions?.includes("supplier_delivery_correction.approve")

  const [draft, setDraft] = useState(() => buildInitialDraft(delivery))
  const [facilities, setFacilities] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open || !delivery) return undefined
    setDraft(buildInitialDraft(delivery))
    setError("")
    let active = true
    SupplierDeliveryService.listSourceFacilityOptions({ limit: 100 })
      .then(res => {
        if (active) setFacilities(Array.isArray(res?.items) ? res.items : [])
      })
      .catch(() => {
        if (active) setFacilities([])
      })
    return () => { active = false }
  }, [open, delivery])

  if (!delivery) return null

  const updateItemFacility = (itemIdx, sourceFacilityId) => {
    setDraft(prev => ({
      ...prev,
      items: prev.items.map((item, idx) => (idx === itemIdx ? { ...item, sourceFacilityId } : item)),
    }))
  }

  const updateLot = (itemIdx, lotIdx, patch) => {
    setDraft(prev => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === itemIdx
          ? {
              ...item,
              lots: item.lots.map((lot, j) => (j === lotIdx ? { ...lot, ...patch } : lot)),
            }
          : item,
      ),
    }))
  }

  const handleSubmit = async event => {
    event.preventDefault()
    if (submitting) return
    setError("")

    const plate = draft.vehiclePlate.trim()
    if (!plate) {
      setError("Vui lòng nhập biển số xe giao hàng.")
      return
    }
    const reason = draft.reason.trim()
    if (!reason) {
      setError("Vui lòng nhập lý do điều chỉnh.")
      return
    }
    if (reason.length > 255) {
      setError("Lý do điều chỉnh tối đa 255 ký tự.")
      return
    }

    const payload = {
      kind: "DELIVERY_DECLARATION",
      recordId: delivery.id,
      reason,
    }
    if (plate !== (delivery.vehiclePlate || "")) payload.vehiclePlate = plate
    const nextDriver = draft.driverName.trim().replace(/\s+/g, " ")
    if (nextDriver !== (delivery.driverName || "")) payload.driverName = nextDriver || null
    const nextPhone = draft.driverPhone.trim()
    if (nextPhone !== (delivery.driverPhone || "")) payload.driverPhone = nextPhone || null

    const itemChanges = []
    for (const item of draft.items) {
      const lotChanges = []
      for (const lot of item.lots) {
        const qtyRaw = String(lot.receivedQuantity || "").trim().replace(",", ".")
        if (!/^\d{1,11}(\.\d{1,3})?$/.test(qtyRaw) || Number(qtyRaw) <= 0) {
          setError(`Số lượng lô ${lot.lotCode || ""} của ${item.ingredientName} không hợp lệ.`)
          return
        }
        if (lot.manufactureDate && lot.expiryDate && lot.manufactureDate > lot.expiryDate) {
          setError(`Hạn sử dụng phải sau ngày sản xuất (${item.ingredientName}).`)
          return
        }
        const entry = { lotId: lot.lotId }
        let touched = false
        if (lot.lotCode.trim() !== lot.origLotCode) {
          if (!lot.lotCode.trim()) {
            setError(`Mã lô của ${item.ingredientName} không được để trống.`)
            return
          }
          entry.lotCode = lot.lotCode.trim()
          touched = true
        }
        if (Number(qtyRaw) !== Number(lot.origReceivedQuantity)) {
          entry.receivedQuantity = qtyRaw
          touched = true
        }
        if (lot.manufactureDate !== lot.origManufactureDate) {
          entry.manufactureDate = lot.manufactureDate || null
          touched = true
        }
        if (lot.expiryDate !== lot.origExpiryDate) {
          entry.expiryDate = lot.expiryDate || null
          touched = true
        }
        if (touched) lotChanges.push(entry)
      }
      const facilityChanged = item.sourceFacilityId && item.sourceFacilityId !== item.origSourceFacilityId
      if (facilityChanged || lotChanges.length > 0) {
        itemChanges.push({
          deliveryItemId: item.deliveryItemId,
          ...(facilityChanged ? { sourceFacilityId: item.sourceFacilityId } : {}),
          ...(lotChanges.length > 0 ? { lots: lotChanges } : {}),
        })
      }
    }
    if (itemChanges.length > 0) payload.items = itemChanges

    if (
      payload.vehiclePlate === undefined &&
      payload.driverName === undefined &&
      payload.driverPhone === undefined &&
      payload.items === undefined
    ) {
      setError("Chưa có thông tin khai báo nào thay đổi so với bản hiện tại.")
      return
    }

    setSubmitting(true)
    try {
      const result = await RecordCorrectionService.create(payload)
      notice({
        msg:
          result?.status === "APPROVED"
            ? "Đã cập nhật khai báo giao hàng và tạo bằng chứng mới."
            : "Đã gửi yêu cầu điều chỉnh khai báo chờ Quản trị NCC duyệt.",
        isSuccess: true,
      })
      onSubmitted?.(result)
      onClose()
    } catch (err) {
      setError(err.message || "Không gửi được yêu cầu điều chỉnh khai báo.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="md">
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle>Điều chỉnh khai báo giao hàng · {delivery.deliveryNo}</DialogTitle>
        <DialogContent dividers>
          <Alert severity={isSupplierAdmin ? "info" : "warning"} sx={{ mb: 2 }}>
            {isSupplierAdmin
              ? "Tài khoản Quản trị NCC khi điều chỉnh sẽ áp dụng ngay và tạo bằng chứng blockchain phiên bản mới (v2 nối về v1)."
              : "Yêu cầu điều chỉnh sẽ được gửi tới Quản trị NCC phê duyệt trước khi cập nhật dữ liệu và niêm phong phiên bản mới."}
          </Alert>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>
            Thông tin vận chuyển
          </Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr 1fr" }, gap: 1.5, mb: 2 }}>
            <TextField
              size="small"
              required
              label="Biển số xe"
              value={draft.vehiclePlate}
              onChange={e => setDraft(prev => ({ ...prev, vehiclePlate: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 40 } }}
            />
            <TextField
              size="small"
              label="Tên tài xế"
              value={draft.driverName}
              onChange={e => setDraft(prev => ({ ...prev, driverName: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />
            <TextField
              size="small"
              label="SĐT tài xế"
              value={draft.driverPhone}
              onChange={e => setDraft(prev => ({ ...prev, driverPhone: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 20 } }}
            />
          </Box>

          <Divider sx={{ my: 2 }} />

          <Typography variant="subtitle2" sx={{ mb: 1.5, fontWeight: 700 }}>
            Nguyên liệu, cơ sở nguồn cung &amp; lô hàng
          </Typography>

          {draft.items.map((item, itemIdx) => (
            <Box
              key={item.deliveryItemId}
              sx={{ p: 1.5, mb: 1.5, borderRadius: 2, border: "1px solid #e2e8f0", bgcolor: "#f8fafc" }}
            >
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1.5, flexWrap: "wrap", mb: 1.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {itemIdx + 1}. {item.ingredientName} ({item.unit})
                </Typography>
                <TextField
                  select
                  size="small"
                  label="Cơ sở nguồn cung"
                  value={item.sourceFacilityId}
                  onChange={e => updateItemFacility(itemIdx, e.target.value)}
                  sx={{ minWidth: 260, bgcolor: "#fff" }}
                >
                  {!facilities.some(f => f.id === item.sourceFacilityId) && item.sourceFacilityId && (
                    <MenuItem value={item.sourceFacilityId}>Cơ sở hiện tại</MenuItem>
                  )}
                  {facilities.map(f => (
                    <MenuItem key={f.id} value={f.id}>
                      {formatSourceFacilityLabel(f)}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>

              {item.lots.length === 0 ? (
                <Typography variant="caption" color="text.secondary">
                  Chưa có thông tin lô chi tiết trên phiếu này.
                </Typography>
              ) : (
                item.lots.map((lot, lotIdx) => (
                  <Box
                    key={lot.lotId}
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "1fr", sm: "1.2fr 0.9fr 1fr 1fr" },
                      gap: 1.25,
                      mt: lotIdx > 0 ? 1 : 0,
                    }}
                  >
                    <TextField
                      size="small"
                      label="Mã lô"
                      value={lot.lotCode}
                      onChange={e => updateLot(itemIdx, lotIdx, { lotCode: e.target.value })}
                      sx={{ bgcolor: "#fff" }}
                      slotProps={{ htmlInput: { maxLength: 80 } }}
                    />
                    <TextField
                      size="small"
                      label={`Số lượng (${lot.unit})`}
                      value={lot.receivedQuantity}
                      onChange={e => updateLot(itemIdx, lotIdx, { receivedQuantity: e.target.value })}
                      sx={{ bgcolor: "#fff" }}
                    />
                    <TextField
                      size="small"
                      type="date"
                      label="Ngày sản xuất"
                      slotProps={{ inputLabel: { shrink: true } }}
                      value={lot.manufactureDate}
                      onChange={e => updateLot(itemIdx, lotIdx, { manufactureDate: e.target.value })}
                      sx={{ bgcolor: "#fff" }}
                    />
                    <TextField
                      size="small"
                      type="date"
                      label="Hạn sử dụng"
                      slotProps={{ inputLabel: { shrink: true } }}
                      value={lot.expiryDate}
                      onChange={e => updateLot(itemIdx, lotIdx, { expiryDate: e.target.value })}
                      sx={{ bgcolor: "#fff" }}
                    />
                  </Box>
                ))
              )}
            </Box>
          ))}

          <TextField
            fullWidth
            required
            multiline
            minRows={2}
            label="Lý do điều chỉnh"
            placeholder="Nêu rõ lý do cần điều chỉnh thông tin khai báo giao hàng..."
            value={draft.reason}
            onChange={e => setDraft(prev => ({ ...prev, reason: e.target.value }))}
            helperText={`${draft.reason.trim().length}/255 ký tự`}
            slotProps={{ htmlInput: { maxLength: 255 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting
              ? "Đang gửi..."
              : isSupplierAdmin
                ? "Xác nhận điều chỉnh (v2)"
                : "Gửi Quản trị NCC duyệt"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

DeclarationCorrectionModal.propTypes = {
  open: PropTypes.bool.isRequired,
  delivery: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSubmitted: PropTypes.func,
}
