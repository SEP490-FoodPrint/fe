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
  FormControlLabel,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from "@mui/material"
import notice from "src/components/Notice"
import RecordCorrectionService from "src/services/RecordCorrectionService"

export default function InspectionCorrectionModal({
  open,
  delivery,
  primaryApproval,
  onClose,
  onSubmitted,
}) {
  const currentDecision = primaryApproval?.decision || "APPROVE"
  const [decision, setDecision] = useState(currentDecision === "APPROVE" ? "REJECT" : "APPROVE")
  const [inspectionNote, setInspectionNote] = useState(primaryApproval?.reason || "")
  const [photoFile, setPhotoFile] = useState(null)
  const [reason, setReason] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open || !primaryApproval) return
    setDecision(primaryApproval.decision === "APPROVE" ? "REJECT" : "APPROVE")
    setInspectionNote(primaryApproval.reason || "")
    setPhotoFile(null)
    setReason("")
    setError("")
  }, [open, primaryApproval, delivery?.id])

  if (!delivery || !primaryApproval) return null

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

    const noteTrimmed = inspectionNote.trim()
    const reasonTrimmed = reason.trim()
    if (!reasonTrimmed) {
      setError("Vui lòng nhập lý do gửi yêu cầu duyệt lại lên Ban Giám hiệu.")
      return
    }
    if (reasonTrimmed.length > 255) {
      setError("Lý do tối đa 255 ký tự.")
      return
    }
    if (decision === "REJECT" && !noteTrimmed) {
      setError("Khi đổi sang Không đạt cần nhập ghi chú/lý do kiểm nhận.")
      return
    }
    const origNote = (primaryApproval.reason || "").trim()
    if (decision === currentDecision && noteTrimmed === origNote && !photoFile) {
      setError("Chưa có thay đổi nào về quyết định, ghi chú hoặc ảnh kiểm nhận.")
      return
    }

    setSubmitting(true)
    try {
      const result = await RecordCorrectionService.create(
        {
          kind: "DELIVERY_INSPECTION",
          recordId: delivery.id,
          reason: reasonTrimmed,
          decision,
          inspectionNote: noteTrimmed || null,
          keepExistingPhoto: !photoFile,
        },
        photoFile,
      )
      notice({
        msg: "Đã gửi yêu cầu duyệt lại kiểm nhận lên Ban Giám hiệu.",
        isSuccess: true,
      })
      onSubmitted?.(result)
      onClose()
    } catch (err) {
      setError(err.message || "Không gửi được yêu cầu duyệt lại.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle>Yêu cầu duyệt lại kiểm nhận · {delivery.deliveryNo}</DialogTitle>
        <DialogContent dividers>
          <Alert severity="info" sx={{ mb: 2 }}>
            Chỉ người duyệt chính được gửi yêu cầu đổi quyết định kiểm nhận (Đạt / Không đạt), ghi chú hoặc ảnh để Ban Giám hiệu duyệt và tạo bằng chứng phiên bản mới.
          </Alert>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
            Quyết định mới
          </Typography>
          <RadioGroup
            row
            value={decision}
            onChange={e => setDecision(e.target.value)}
            sx={{ mb: 1.5 }}
          >
            <FormControlLabel value="APPROVE" control={<Radio size="small" />} label="Đạt / Tiếp nhận" />
            <FormControlLabel value="REJECT" control={<Radio size="small" />} label="Không đạt / Từ chối" />
          </RadioGroup>

          <TextField
            fullWidth
            multiline
            minRows={2}
            label={decision === "REJECT" ? "Ghi chú kiểm nhận (bắt buộc khi Không đạt)" : "Ghi chú kiểm nhận"}
            value={inspectionNote}
            onChange={e => setInspectionNote(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
            sx={{ mb: 2 }}
          />

          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
              Ảnh kiểm nhận mới (không bắt buộc — mặc định giữ ảnh hiện tại)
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
            label="Lý do gửi Ban Giám hiệu duyệt lại"
            placeholder="Nêu rõ lý do cần đổi quyết định hoặc cập nhật biên bản kiểm nhận..."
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

InspectionCorrectionModal.propTypes = {
  open: PropTypes.bool.isRequired,
  delivery: PropTypes.object,
  primaryApproval: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSubmitted: PropTypes.func,
}
