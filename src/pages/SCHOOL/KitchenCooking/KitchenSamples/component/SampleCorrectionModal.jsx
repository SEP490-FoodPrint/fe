import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { TextField } from "@mui/material"
import { FlaskConical } from "lucide-react"
import notice from "src/components/Notice"
import PhotoPicker from "src/components/PhotoPicker"
import {
  CorrectionDialog,
  correctionDialogStyles as styles,
} from "src/components/RecordCorrectionDialog"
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

  const reasonLength = reason.trim().length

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
    if (
      !/^\d{1,11}(\.\d{1,3})?$/.test(qtyNormalized) ||
      Number(qtyNormalized) <= 0
    ) {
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
    <CorrectionDialog
      open={open}
      onClose={onClose}
      onSubmit={handleSubmit}
      icon={FlaskConical}
      title={`Yêu cầu điều chỉnh mẫu lưu · ${sample.dishName}`}
      subtitle="Đề xuất Ban Giám hiệu phê duyệt cập nhật vị trí lưu, lượng mẫu hoặc ảnh"
      infoText="Thay đổi tủ/ngăn lưu mẫu, lượng mẫu, thời điểm hoặc ảnh sẽ được gửi lên Ban Giám hiệu phê duyệt trước khi cập nhật và tạo bằng chứng phiên bản mới."
      error={error}
      submitting={submitting}
      submitLabel="Gửi BGH duyệt"
    >
      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>Vị trí &amp; thông số mẫu lưu</h3>
        </div>
        <div className={modalStyles.formGrid}>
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
        </div>

        <div className={styles.grid2}>
          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="sc-quantity">
                Lượng mẫu ({sample.unit || ""})
                <span className={styles.required}>*</span>
              </label>
            </div>
            <TextField
              id="sc-quantity"
              fullWidth
              size="small"
              required
              value={quantity}
              disabled={submitting}
              onChange={e => setQuantity(e.target.value)}
            />
          </div>
          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="sc-sampled-at">
                Thời điểm lấy mẫu <span className={styles.required}>*</span>
              </label>
            </div>
            <TextField
              id="sc-sampled-at"
              fullWidth
              size="small"
              required
              type="datetime-local"
              value={sampledLocal}
              disabled={submitting}
              onChange={e => setSampledLocal(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>Ảnh mẫu lưu mới</h3>
          <span className={styles.sectionHint}>
            Mặc định giữ ảnh hiện tại nếu không tải mới
          </span>
        </div>
        <PhotoPicker
          value={photoFile}
          onChange={setPhotoFile}
          disabled={submitting}
          required={false}
          hideLabel
        />
      </div>

      <div className={styles.field}>
        <div className={styles.labelRow}>
          <label htmlFor="sc-reason">
            Lý do điều chỉnh <span className={styles.required}>*</span>
          </label>
          <span
            className={`${styles.charCount} ${
              reasonLength > 255 ? styles.charCountOver : ""
            }`}
          >
            {reasonLength}/255
          </span>
        </div>
        <TextField
          id="sc-reason"
          fullWidth
          required
          multiline
          minRows={2}
          placeholder="Nêu rõ lý do cần điều chỉnh thông tin mẫu lưu..."
          value={reason}
          disabled={submitting}
          onChange={e => setReason(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 255 } }}
        />
      </div>
    </CorrectionDialog>
  )
}

SampleCorrectionModal.propTypes = {
  open: PropTypes.bool.isRequired,
  sample: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSubmitted: PropTypes.func,
}
