import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material"
import notice from "src/components/Notice"
import RecordCorrectionService from "src/services/RecordCorrectionService"
import StorageUnitField from "./StorageUnitField"
import modalStyles from "./CreateSampleModal.module.scss"

const VN_OFFSET_MS = 7 * 60 * 60 * 1000

function toVnLocalInput(iso) {
  if (!iso) return ""
  const ms = new Date(iso).getTime()
  if (Number.isNaN(ms)) return ""
  return new Date(ms + VN_OFFSET_MS).toISOString().slice(0, 16)
}

function vnLocalToIso(localStr) {
  if (!localStr) return ""
  return `${localStr}:00+07:00`
}

function extractCompartment(storageLocation) {
  const match = /(?:^| – )(Ngăn [1-9]\d*)$/.exec(storageLocation || "")
  return match ? match[1] : ""
}

export default function SampleCorrectionModal({
  open,
  sample,
  onClose,
  onSubmitted,
}) {
  const [unitId, setUnitId] = useState("")
  const [compartment, setCompartment] = useState("")
  const [quantity, setQuantity] = useState("")
  const [sampledLocal, setSampledLocal] = useState("")
  const [photoFile, setPhotoFile] = useState(null)
  const [reason, setReason] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open || !sample) return
    setUnitId(sample.storageUnitId || "")
    setCompartment(extractCompartment(sample.storageLocation))
    setQuantity(sample.quantity != null ? String(sample.quantity) : "")
    setSampledLocal(toVnLocalInput(sample.sampledAt))
    setPhotoFile(null)
    setReason("")
    setError("")
  }, [open, sample])

  if (!sample) return null

  const handlePhotoChange = event => {
    const file = event.target.files?.[0] || null
    if (!file) {
      setPhotoFile(null)
      return
    }
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Chỉ nhận ảnh JPG hoặc PNG.")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Ảnh tối đa 5 MB.")
      return
    }
    setError("")
    setPhotoFile(file)
  }

  const handleSubmit = async event => {
    event.preventDefault()
    if (submitting) return
    setError("")

    const reasonTrimmed = reason.trim()
    if (!reasonTrimmed) {
      setError("Vui lòng nhập lý do điều chỉnh mẫu lưu.")
      return
    }
    if (reasonTrimmed.length > 255) {
      setError("Lý do tối đa 255 ký tự.")
      return
    }
    if (!unitId || !compartment) {
      setError("Vui lòng chọn tủ và ngăn lưu mẫu.")
      return
    }
    const qtyNormalized = String(quantity || "").trim().replace(",", ".")
    if (!/^\d{1,11}(\.\d{1,3})?$/.test(qtyNormalized) || Number(qtyNormalized) <= 0) {
      setError("Lượng mẫu không hợp lệ.")
      return
    }
    if (!sampledLocal) {
      setError("Vui lòng chọn thời điểm lấy mẫu.")
      return
    }

    const payload = {
      kind: "RETAINED_SAMPLE",
      recordId: sample.id,
      reason: reasonTrimmed,
    }
    const origComp = extractCompartment(sample.storageLocation)
    if (unitId !== (sample.storageUnitId || "")) payload.storageUnitId = unitId
    if (unitId !== (sample.storageUnitId || "") || compartment !== origComp) {
      payload.storageLocation = compartment
    }
    if (Number(qtyNormalized) !== Number(sample.quantity)) {
      payload.quantity = qtyNormalized
    }
    const origLocal = toVnLocalInput(sample.sampledAt)
    if (sampledLocal !== origLocal) {
      payload.sampledAt = vnLocalToIso(sampledLocal)
    }

    const hasFieldChange =
      payload.storageUnitId !== undefined ||
      payload.storageLocation !== undefined ||
      payload.quantity !== undefined ||
      payload.sampledAt !== undefined ||
      Boolean(photoFile)
    if (!hasFieldChange) {
      setError("Chưa có thông tin mẫu lưu nào thay đổi.")
      return
    }

    setSubmitting(true)
    try {
      const result = await RecordCorrectionService.create(payload, photoFile)
      notice({
        msg: "Đã gửi yêu cầu điều chỉnh mẫu lưu lên Ban Giám hiệu.",
        isSuccess: true,
      })
      onSubmitted?.(result)
      onClose()
    } catch (err) {
      setError(err.message || "Không gửi được yêu cầu điều chỉnh mẫu lưu.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle>Yêu cầu điều chỉnh mẫu lưu · {sample.dishName}</DialogTitle>
        <DialogContent dividers>
          <Alert severity="info" sx={{ mb: 2 }}>
            Thay đổi tủ/ngăn lưu mẫu, lượng mẫu, thời điểm hoặc ảnh sẽ được gửi lên Ban Giám hiệu phê duyệt trước khi cập nhật và tạo bằng chứng phiên bản mới.
          </Alert>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Box sx={{ display: "grid", gap: 1.5, mb: 2 }}>
            <StorageUnitField
              styles={modalStyles}
              unitId={unitId}
              onUnitChange={setUnitId}
              position={compartment}
              onPositionChange={setCompartment}
              disabled={submitting}
              excludeSampleId={sample.id}
              allowCurrentUnitId={sample.storageUnitId || ""}
            />
          </Box>

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.5, mb: 2 }}>
            <TextField
              size="small"
              required
              label={`Lượng mẫu (${sample.unit || ""})`}
              value={quantity}
              onChange={e => setQuantity(e.target.value)}
            />
            <TextField
              size="small"
              required
              type="datetime-local"
              label="Thời điểm lấy mẫu"
              slotProps={{ inputLabel: { shrink: true } }}
              value={sampledLocal}
              onChange={e => setSampledLocal(e.target.value)}
            />
          </Box>

          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
              Ảnh mẫu lưu mới (không bắt buộc)
            </Typography>
            <input
              type="file"
              accept="image/jpeg,image/png"
              onChange={handlePhotoChange}
              disabled={submitting}
            />
            {photoFile && (
              <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.5 }}>
                Đã chọn: {photoFile.name}
              </Typography>
            )}
          </Box>

          <TextField
            fullWidth
            required
            multiline
            minRows={2}
            label="Lý do điều chỉnh"
            placeholder="Nêu rõ lý do cần điều chỉnh thông tin mẫu lưu..."
            value={reason}
            onChange={e => setReason(e.target.value)}
            helperText={`${reason.trim().length}/255 ký tự`}
            slotProps={{ htmlInput: { maxLength: 255 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting ? "Đang gửi..." : "Gửi BGH duyệt"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

SampleCorrectionModal.propTypes = {
  open: PropTypes.bool.isRequired,
  sample: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSubmitted: PropTypes.func,
}
