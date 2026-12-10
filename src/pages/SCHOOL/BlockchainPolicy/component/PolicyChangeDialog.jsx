import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material"
import { dmy } from "./policyFormat"
import styles from "./PolicyChangeDialog.module.scss"

const REASON_MIN = 10
const REASON_MAX = 500

/** Hệ quả của lần đổi, nói trước khi người dùng xác nhận. */
const consequences = (enabled, from) =>
  enabled
    ? [
        `Từ ${from}, kiểm nhận, mẻ nấu, lưu mẫu và phân bổ suất mới được ghi lại lên blockchain.`,
        "Giai đoạn đã tắt không được ghi bù; trang truy xuất vẫn ghi rõ giai đoạn đó trường không ghi.",
      ]
    : [
        `Từ ${from}, kiểm nhận, mẻ nấu, lưu mẫu và phân bổ suất mới không được ghi lên blockchain.`,
        "Trang truy xuất, kể cả của phụ huynh, ghi rõ các công đoạn này không ghi blockchain theo chính sách của trường.",
        "Bằng chứng đã ghi giữ nguyên; điều chỉnh của bản ghi đã có bằng chứng vẫn được ghi tiếp.",
      ]

export default function PolicyChangeDialog({ open, enabled, effectiveFrom, saving, onClose, onConfirm }) {
  const [reason, setReason] = useState("")
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (open) {
      setReason("")
      setTouched(false)
    }
  }, [open])

  const trimmed = reason.trim()
  const tooShort = trimmed.length < REASON_MIN
  const from = `thứ Hai ${dmy(effectiveFrom)}`

  const submit = () => {
    setTouched(true)
    if (!tooShort) onConfirm(trimmed)
  }

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="sm" fullWidth>
      <DialogTitle>{enabled ? "Bật lại ghi blockchain" : "Tắt ghi blockchain"}</DialogTitle>
      <DialogContent>
        <ul className={styles.list}>
          {consequences(enabled, from).map(line => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <TextField
          label="Lý do"
          required
          fullWidth
          multiline
          minRows={3}
          value={reason}
          disabled={saving}
          onChange={event => setReason(event.target.value.slice(0, REASON_MAX))}
          onBlur={() => setTouched(true)}
          error={touched && tooShort}
          helperText={
            touched && tooShort
              ? `Lý do cần ít nhất ${REASON_MIN} ký tự.`
              : `${trimmed.length}/${REASON_MAX}`
          }
        />
      </DialogContent>
      <DialogActions>
        <Button disabled={saving} onClick={onClose}>
          Huỷ
        </Button>
        <Button
          variant="contained"
          color={enabled ? "primary" : "warning"}
          disabled={saving}
          onClick={submit}
        >
          {saving ? "Đang lưu..." : `Đặt lịch từ ${dmy(effectiveFrom)}`}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

PolicyChangeDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  enabled: PropTypes.bool.isRequired,
  effectiveFrom: PropTypes.string,
  saving: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
}

PolicyChangeDialog.defaultProps = { effectiveFrom: "", saving: false }
