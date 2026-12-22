import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { TextField } from "@mui/material"
import { CheckCircle2, ClipboardCheck, XCircle } from "lucide-react"
import notice from "src/components/Notice"
import PhotoPicker from "src/components/PhotoPicker"
import {
  CorrectionDialog,
  correctionDialogStyles as styles,
} from "src/components/RecordCorrectionDialog"
import RecordCorrectionService from "src/services/RecordCorrectionService"

export default function InspectionCorrectionModal({
  open,
  delivery,
  primaryApproval,
  onClose,
  onSubmitted,
}) {
  const currentDecision = primaryApproval?.decision || "APPROVE"
  const [decision, setDecision] = useState(
    currentDecision === "APPROVE" ? "REJECT" : "APPROVE",
  )
  const [inspectionNote, setInspectionNote] = useState(
    primaryApproval?.reason || "",
  )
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

  const reasonLength = reason.trim().length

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
    if (
      decision === currentDecision &&
      noteTrimmed === origNote &&
      !photoFile
    ) {
      setError(
        "Chưa có thay đổi nào về quyết định, ghi chú hoặc ảnh kiểm nhận.",
      )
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
    <CorrectionDialog
      open={open}
      onClose={onClose}
      onSubmit={handleSubmit}
      icon={ClipboardCheck}
      title={`Yêu cầu duyệt lại kiểm nhận · ${delivery.deliveryNo}`}
      subtitle="Đề xuất Ban Giám hiệu phê duyệt cập nhật biên bản kiểm nhận đã chốt"
      infoText="Chỉ người duyệt chính được gửi yêu cầu đổi quyết định kiểm nhận (Đạt / Không đạt), ghi chú hoặc ảnh để Ban Giám hiệu duyệt và tạo bằng chứng phiên bản mới."
      error={error}
      submitting={submitting}
      submitLabel="Gửi BGH duyệt"
    >
      <div className={styles.field}>
        <div className={styles.labelRow}>
          <span id="ic-decision-label" className={styles.fieldLegend}>
            Quyết định mới <span className={styles.required}>*</span>
          </span>
        </div>
        <div
          className={styles.decisionGrid}
          role="radiogroup"
          aria-labelledby="ic-decision-label"
        >
          <button
            type="button"
            role="radio"
            aria-checked={decision === "APPROVE"}
            disabled={submitting}
            className={`${styles.decisionCard} ${
              decision === "APPROVE" ? styles.decisionApproveActive : ""
            }`}
            onClick={() => setDecision("APPROVE")}
          >
            <span className={styles.decisionCardIcon} aria-hidden="true">
              <CheckCircle2 size={17} />
            </span>
            <span className={styles.decisionCardText}>
              <span className={styles.decisionCardLabel}>Đạt / Tiếp nhận</span>
              <span className={styles.decisionCardSub}>Chấp nhận đợt giao</span>
            </span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={decision === "REJECT"}
            disabled={submitting}
            className={`${styles.decisionCard} ${
              decision === "REJECT" ? styles.decisionRejectActive : ""
            }`}
            onClick={() => setDecision("REJECT")}
          >
            <span className={styles.decisionCardIcon} aria-hidden="true">
              <XCircle size={17} />
            </span>
            <span className={styles.decisionCardText}>
              <span className={styles.decisionCardLabel}>
                Không đạt / Từ chối
              </span>
              <span className={styles.decisionCardSub}>Từ chối đợt giao</span>
            </span>
          </button>
        </div>
      </div>

      <div className={styles.field}>
        <div className={styles.labelRow}>
          <label htmlFor="ic-note">
            Ghi chú kiểm nhận{" "}
            {decision === "REJECT" ? (
              <span className={styles.required}>*</span>
            ) : null}
          </label>
        </div>
        <TextField
          id="ic-note"
          fullWidth
          multiline
          minRows={2}
          placeholder={
            decision === "REJECT"
              ? "Bắt buộc nhập ghi chú/lý do không đạt khi chuyển sang Từ chối..."
              : "Nhập ghi chú kiểm nhận (nếu có thay đổi)..."
          }
          value={inspectionNote}
          disabled={submitting}
          onChange={e => setInspectionNote(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
      </div>

      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>Ảnh kiểm nhận mới</h3>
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
          <label htmlFor="ic-reason">
            Lý do gửi Ban Giám hiệu duyệt lại{" "}
            <span className={styles.required}>*</span>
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
          id="ic-reason"
          fullWidth
          required
          multiline
          minRows={2}
          placeholder="Nêu rõ lý do cần đổi quyết định hoặc cập nhật biên bản kiểm nhận..."
          value={reason}
          disabled={submitting}
          onChange={e => setReason(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 255 } }}
        />
      </div>
    </CorrectionDialog>
  )
}

InspectionCorrectionModal.propTypes = {
  open: PropTypes.bool.isRequired,
  delivery: PropTypes.object,
  primaryApproval: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSubmitted: PropTypes.func,
}
