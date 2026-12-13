import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material"
import { InfoOutlined, WarningAmberOutlined } from "@mui/icons-material"
import FoodSafetyIncidentService, {
  CANCELLATION_REASON,
  CANCELLATION_REASON_OPTIONS,
  extractApiError,
  PRELIMINARY_ASSESSMENT,
  PRELIMINARY_ASSESSMENT_OPTIONS,
} from "src/services/FoodSafetyIncidentService"
import styles from "../FoodSafetyIncidents.module.scss"

/**
 * GĐ1 (D6): Chuyển tiếp hồ sơ lên ATTP — pure JSON { preliminaryAssessment, preliminaryNote? }.
 * Đã bỏ hoàn toàn tải file đính kèm ở bước chuyển tiếp; ATTP xem các tệp chứng cứ gốc của phiếu.
 */
export function ForwardIncidentDialog({
  open,
  incidentId,
  onClose,
  onSuccess,
  onConflict,
}) {
  const [preliminaryAssessment, setPreliminaryAssessment] = useState(
    PRELIMINARY_ASSESSMENT.SCHOOL_MEAL_SUSPECTED,
  )
  const [preliminaryNote, setPreliminaryNote] = useState("")
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setPreliminaryAssessment(PRELIMINARY_ASSESSMENT.SCHOOL_MEAL_SUSPECTED)
      setPreliminaryNote("")
      setFieldErrors({})
      setSubmitError("")
    }
  }, [open])

  const handleSubmit = async event => {
    event.preventDefault()
    if (submitting) return
    if (preliminaryNote.trim().length > 2000) {
      setFieldErrors({
        preliminaryNote: "Ghi chú sơ bộ không được vượt quá 2000 ký tự.",
      })
      return
    }

    const payload = { preliminaryAssessment }
    if (preliminaryNote.trim()) {
      payload.preliminaryNote = preliminaryNote.trim()
    }

    setSubmitting(true)
    setSubmitError("")
    setFieldErrors({})
    try {
      const updated = await FoodSafetyIncidentService.forwardIncident(
        incidentId,
        payload,
      )
      onSuccess(updated)
    } catch (error) {
      const parsed = extractApiError(
        error,
        "Không thể chuyển hồ sơ tới đơn vị ATTP lúc này.",
      )
      if (parsed.status === 400 && Object.keys(parsed.fields).length > 0) {
        setFieldErrors(parsed.fields)
      }
      if (parsed.status === 409) {
        setSubmitError(parsed.message)
        onConflict?.(parsed.message)
      } else {
        setSubmitError(parsed.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="sm"
      fullWidth
    >
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          Xác minh và chuyển hồ sơ tới ATTP
        </DialogTitle>
        <DialogContent dividers>
          <div className={styles.formStack}>
            <div className={`${styles.banner} ${styles.bannerInfo}`}>
              <InfoOutlined fontSize="small" sx={{ mt: "1px", flexShrink: 0 }} />
              <span>
                Theo quy định quản lý ATTP, ngay cả khi nhận định sơ bộ là từ
                nguồn ăn bên ngoài trường, nhà trường vẫn phải chuyển hồ sơ tới
                đơn vị ATTP cấp xã. Các tệp đính kèm gốc của phiếu sẽ được gửi
                nguyên trạng tới ATTP.
              </span>
            </div>

            {submitError ? (
              <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
                <WarningAmberOutlined
                  fontSize="small"
                  sx={{ mt: "1px", flexShrink: 0 }}
                />
                <span>{submitError}</span>
              </div>
            ) : null}

            <div className={styles.fieldGroup}>
              <label htmlFor="forward-assessment" className={styles.fieldLabel}>
                Nhận định sơ bộ
                <span className={styles.requiredMark}>*</span>
              </label>
              <select
                id="forward-assessment"
                className={`${styles.selectInput} ${
                  fieldErrors.preliminaryAssessment ? styles.inputError : ""
                }`}
                style={{ width: "100%" }}
                value={preliminaryAssessment}
                onChange={e => {
                  setPreliminaryAssessment(e.target.value)
                  setFieldErrors({})
                }}
                disabled={submitting}
              >
                {PRELIMINARY_ASSESSMENT_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {fieldErrors.preliminaryAssessment ? (
                <span className={styles.fieldError}>
                  {fieldErrors.preliminaryAssessment}
                </span>
              ) : null}
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="forward-note" className={styles.fieldLabel}>
                Ghi chú xác minh sơ bộ (không bắt buộc)
              </label>
              <textarea
                id="forward-note"
                maxLength={2000}
                className={`${styles.textareaInput} ${
                  fieldErrors.preliminaryNote ? styles.inputError : ""
                }`}
                placeholder="Ghi nhận kết quả kiểm tra ban đầu tại trường, số lớp bị ảnh hưởng, tình hình học sinh..."
                value={preliminaryNote}
                onChange={e => {
                  setPreliminaryNote(e.target.value)
                  setFieldErrors({})
                }}
                disabled={submitting}
              />
              {fieldErrors.preliminaryNote ? (
                <span className={styles.fieldError}>
                  {fieldErrors.preliminaryNote}
                </span>
              ) : null}
            </div>
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button
            type="button"
            variant="outlined"
            color="inherit"
            onClick={onClose}
            disabled={submitting}
          >
            Đóng
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="primary"
            disabled={submitting}
          >
            {submitting ? "Đang chuyển..." : "Chuyển hồ sơ tới ATTP"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

ForwardIncidentDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  incidentId: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
  onConflict: PropTypes.func,
}

export function CancelIncidentDialog({
  open,
  incidentId,
  onClose,
  onSuccess,
  onConflict,
}) {
  const [reason, setReason] = useState(CANCELLATION_REASON.DUPLICATE_REPORT)
  const [note, setNote] = useState("")
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setReason(CANCELLATION_REASON.DUPLICATE_REPORT)
      setNote("")
      setFieldErrors({})
      setSubmitError("")
    }
  }, [open])

  const handleSubmit = async event => {
    event.preventDefault()
    if (submitting) return
    const trimmed = note.trim()
    const errors = {}
    if (!trimmed) {
      errors.note = "Vui lòng nhập lý do chi tiết khi hủy hồ sơ."
    } else if (trimmed.length > 2000) {
      errors.note = "Ghi chú hủy không được vượt quá 2000 ký tự."
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setSubmitting(true)
    setSubmitError("")
    setFieldErrors({})
    try {
      const updated = await FoodSafetyIncidentService.cancelIncident(
        incidentId,
        { reason, note: trimmed },
      )
      onSuccess(updated)
    } catch (error) {
      const parsed = extractApiError(
        error,
        "Không thể hủy báo cáo ngộ độc lúc này.",
      )
      if (parsed.status === 400 && Object.keys(parsed.fields).length > 0) {
        setFieldErrors(parsed.fields)
      }
      if (parsed.status === 409) {
        onConflict?.(parsed.message)
      }
      setSubmitError(parsed.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="sm"
      fullWidth
    >
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          Hủy báo cáo ngộ độc tại trường
        </DialogTitle>
        <DialogContent dividers>
          <div className={styles.formStack}>
            <div className={`${styles.banner} ${styles.bannerWarning}`}>
              <WarningAmberOutlined
                fontSize="small"
                sx={{ mt: "1px", flexShrink: 0 }}
              />
              <span>
                Chỉ hủy hồ sơ khi báo cáo bị trùng lặp hoặc nhập sai thông tin.
                Hồ sơ sau khi hủy không thể chuyển sang ATTP.
              </span>
            </div>

            {submitError ? (
              <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
                <WarningAmberOutlined
                  fontSize="small"
                  sx={{ mt: "1px", flexShrink: 0 }}
                />
                <span>{submitError}</span>
              </div>
            ) : null}

            <div className={styles.fieldGroup}>
              <label htmlFor="cancel-reason" className={styles.fieldLabel}>
                Lý do hủy
                <span className={styles.requiredMark}>*</span>
              </label>
              <select
                id="cancel-reason"
                className={`${styles.selectInput} ${
                  fieldErrors.reason ? styles.inputError : ""
                }`}
                style={{ width: "100%" }}
                value={reason}
                onChange={e => {
                  setReason(e.target.value)
                  setFieldErrors({})
                }}
                disabled={submitting}
              >
                {CANCELLATION_REASON_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {fieldErrors.reason ? (
                <span className={styles.fieldError}>{fieldErrors.reason}</span>
              ) : null}
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="cancel-note" className={styles.fieldLabel}>
                Ghi chú giải trình
                <span className={styles.requiredMark}>*</span>
              </label>
              <textarea
                id="cancel-note"
                maxLength={2000}
                className={`${styles.textareaInput} ${
                  fieldErrors.note ? styles.inputError : ""
                }`}
                placeholder="Nêu rõ mã hồ sơ bị trùng hoặc sai sót cụ thể..."
                value={note}
                onChange={e => {
                  setNote(e.target.value)
                  setFieldErrors(prev => ({ ...prev, note: "" }))
                }}
                disabled={submitting}
              />
              {fieldErrors.note ? (
                <span className={styles.fieldError}>{fieldErrors.note}</span>
              ) : null}
            </div>
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button
            type="button"
            variant="outlined"
            color="inherit"
            onClick={onClose}
            disabled={submitting}
          >
            Đóng
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="error"
            disabled={submitting}
          >
            {submitting ? "Đang hủy..." : "Xác nhận hủy hồ sơ"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

CancelIncidentDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  incidentId: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
  onConflict: PropTypes.func,
}
