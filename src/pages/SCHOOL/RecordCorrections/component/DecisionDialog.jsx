import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from "@mui/material"
import { CheckCircle2, XCircle } from "lucide-react"
import styles from "./DecisionDialog.module.scss"

const NOTE_MAX = 255

/** Duyệt chỉ cần xác nhận vì sẽ ghi dữ liệu mới và bằng chứng mới; từ chối bắt buộc ghi chú. */
function DecisionDialog({ type, correction, submitting, onClose, onConfirm }) {
  const [note, setNote] = useState("")
  const [error, setError] = useState("")
  const isReject = type === "reject"
  const open = Boolean(type && correction)
  const nextVersion = (correction?.baseProof?.version || 0) + 1

  useEffect(() => {
    if (open) {
      setNote("")
      setError("")
    }
  }, [open, type])

  const submit = () => {
    if (submitting) return
    if (!isReject) return onConfirm()
    const value = note.trim()
    if (!value) return setError("Nhập lý do để người gửi biết cần làm gì.")
    if (value.length > NOTE_MAX) return setError(`Tối đa ${NOTE_MAX} ký tự.`)
    return onConfirm(value)
  }

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm" slotProps={{ paper: { className: styles.paper } }}>
      <DialogTitle className={styles.title}>
        <span className={isReject ? styles.rejectIcon : styles.approveIcon}>
          {isReject ? <XCircle size={20} /> : <CheckCircle2 size={20} />}
        </span>
        {isReject ? "Từ chối điều chỉnh" : "Duyệt điều chỉnh"}
      </DialogTitle>
      <DialogContent className={styles.content}>
        {correction && (
          <p className={styles.subject}>
            {correction.kindLabel} · {correction.recordLabel}
          </p>
        )}
        {isReject ? (
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label="Lý do từ chối"
            value={note}
            error={Boolean(error)}
            helperText={error || `${note.trim().length}/${NOTE_MAX}`}
            onChange={event => {
              setNote(event.target.value)
              if (error) setError("")
            }}
          />
        ) : (
          correction?.baseProof && (
            <Alert severity="info" variant="outlined">
              Bằng chứng v{correction.baseProof.version} giữ nguyên. Hệ thống tạo bằng chứng v{nextVersion} cho dữ liệu mới.
            </Alert>
          )
        )}
      </DialogContent>
      <DialogActions className={styles.actions}>
        <Button onClick={onClose} disabled={submitting}>
          Huỷ
        </Button>
        <Button variant="contained" color={isReject ? "error" : "primary"} onClick={submit} disabled={submitting}>
          {isReject ? "Từ chối" : "Duyệt"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

DecisionDialog.propTypes = {
  type: PropTypes.oneOf(["approve", "reject", null]),
  correction: PropTypes.shape({
    kindLabel: PropTypes.string,
    recordLabel: PropTypes.string,
    baseProof: PropTypes.shape({ version: PropTypes.number }),
  }),
  submitting: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
}

export default DecisionDialog
