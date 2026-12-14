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
  extractApiError,
} from "src/services/FoodSafetyIncidentService"
import { SampleAssessmentFormSection } from "./SampleAssessmentFields"
import useSampleAssessmentForm from "./useSampleAssessmentForm"
import styles from "../FoodSafetyIncidents.module.scss"

/**
 * v2.1 (E13): Cán bộ ATTP sửa xác nhận mẫu lưu khi phiếu đã có kết quả (chưa đóng),
 * dùng lại đúng phần xác nhận của form ghi kết quả; gửi `PUT /:id/sample-assessments` thay toàn bộ tập.
 */
function EditSampleAssessmentsDialog({ open, incidentId, onClose, onSuccess }) {
  const [submitError, setSubmitError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const form = useSampleAssessmentForm({ incidentId, open })
  const editable = Boolean(form.options?.editable)

  useEffect(() => {
    if (open) setSubmitError("")
  }, [open, incidentId])

  const handleSubmit = async event => {
    event.preventDefault()
    if (submitting || !form.options || !editable) return
    const errors = form.validate()
    const errorCount = Object.keys(errors).length
    if (errorCount > 0) {
      form.setErrors(errors)
      form.setGeneralErrors([])
      setSubmitError(`Chưa thể lưu: còn ${errorCount} mục cần bổ sung hoặc sửa.`)
      form.focusFirstError(errors)
      return
    }

    const { sampleAssessments, mealAssessments, sampleKeys, mealKeys } = form.serialize()
    setSubmitting(true)
    setSubmitError("")
    try {
      const saved = await FoodSafetyIncidentService.updateSampleAssessments(incidentId, {
        sampleAssessments,
        mealAssessments,
      })
      onSuccess(saved)
    } catch (error) {
      const parsed = extractApiError(error, "Không thể lưu xác nhận mẫu lưu lúc này.")
      if (parsed.status === 400 && Object.keys(parsed.fields).length > 0) {
        const mapped = form.applyServerErrors(parsed.fields, { sampleKeys, mealKeys })
        form.focusFirstError(mapped.errors)
      }
      // 409: phiếu đã đóng, hoặc lô bỏ chọn đang là căn cứ của chế tài từ chính phiếu này.
      setSubmitError(parsed.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={(_, reason) => {
        if (submitting || reason === "backdropClick") return
        onClose()
      }}
      maxWidth="md"
      fullWidth
      scroll="paper"
      aria-labelledby="edit-assessment-title"
    >
      <form onSubmit={handleSubmit} noValidate className={styles.dialogForm}>
        <DialogTitle id="edit-assessment-title" sx={{ fontWeight: 700, fontSize: 18 }}>
          Sửa xác nhận mẫu lưu
        </DialogTitle>
        <DialogContent dividers>
          <div className={styles.formStack}>
            <div className={`${styles.banner} ${styles.bannerInfo}`}>
              <InfoOutlined fontSize="small" sx={{ mt: "1px", flexShrink: 0 }} />
              <span>
                Lưu sẽ thay toàn bộ xác nhận hiện có và ghi người sửa, thời điểm sửa. Bữa nào đổi kết
                luận thì BGH và người tạo phiếu nhận lại email kết quả.
              </span>
            </div>

            {form.options && !editable ? (
              <div className={`${styles.banner} ${styles.bannerWarning}`} role="status">
                <WarningAmberOutlined fontSize="small" sx={{ mt: "1px", flexShrink: 0 }} />
                <span>Hồ sơ hiện không cho phép sửa xác nhận mẫu lưu.</span>
              </div>
            ) : null}

            {submitError ? (
              <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
                <WarningAmberOutlined fontSize="small" sx={{ mt: "1px", flexShrink: 0 }} />
                <span>{submitError}</span>
              </div>
            ) : null}

            <SampleAssessmentFormSection form={form} disabled={submitting || !editable} />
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
            Hủy
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="primary"
            disabled={submitting || form.loading || !form.options || !editable}
          >
            {submitting ? "Đang lưu..." : "Lưu xác nhận"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

EditSampleAssessmentsDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  incidentId: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
}

export default EditSampleAssessmentsDialog
