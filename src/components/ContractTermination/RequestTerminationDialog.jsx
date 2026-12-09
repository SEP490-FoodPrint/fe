import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Radio,
  RadioGroup,
  TextField,
} from "@mui/material"
import ContractTerminationService from "src/services/ContractTerminationService"
import styles from "./RequestTerminationDialog.module.scss"

/**
 * Gửi yêu cầu chấm dứt hợp đồng. Trường (BGH) được chọn chấm dứt khẩn; nhà cung cấp chỉ hủy liên kết.
 * Không cần bên kia đồng ý: bên kia chỉ bấm "Đã nhận thông báo".
 */
function RequestTerminationDialog({
  open,
  contract,
  partnerName,
  side,
  canUrgent,
  onClose,
  onDone,
}) {
  const [urgent, setUrgent] = useState(false)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open) return
    setUrgent(false)
    setReason("")
    setError("")
  }, [open])

  const submit = async () => {
    if (!reason.trim()) {
      setError("Vui lòng nhập lý do.")
      return
    }
    setBusy(true)
    setError("")
    try {
      const response = await ContractTerminationService.request({
        contractId: contract.id,
        reason: reason.trim(),
        ...(canUrgent ? { urgent } : {}),
      })
      onDone(response.data)
    } catch (failure) {
      setError(failure?.message || "Chưa gửi được yêu cầu. Vui lòng thử lại.")
    } finally {
      setBusy(false)
    }
  }

  const other = side === "SCHOOL" ? "nhà cung cấp" : "nhà trường"
  return (
    <Dialog
      open={open}
      onClose={() => !busy && onClose()}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle>
        {urgent ? "Chấm dứt khẩn hợp đồng" : "Hủy liên kết hợp đồng"}
        {contract?.number ? ` ${contract.number}` : ""}
        {partnerName ? ` với ${partnerName}` : ""}
      </DialogTitle>
      <DialogContent className={styles.content}>
        {canUrgent && (
          <RadioGroup
            value={urgent ? "urgent" : "normal"}
            onChange={event => setUrgent(event.target.value === "urgent")}
            className={styles.options}
          >
            <FormControlLabel
              value="normal"
              disabled={busy}
              control={<Radio />}
              label={
                <span className={styles.option}>
                  <strong>Hủy liên kết</strong>
                  <small>
                    Hợp đồng vẫn dùng được đến hết ngày học cuối cùng của tuần
                    này.
                  </small>
                </span>
              }
            />
            <FormControlLabel
              value="urgent"
              disabled={busy}
              control={<Radio />}
              label={
                <span className={styles.option}>
                  <strong>Chấm dứt khẩn</strong>
                  <small>
                    Hợp đồng kết thúc ngay hôm nay, sau khi bếp phân bổ suất ăn
                    xong bữa cuối cùng trong ngày.
                  </small>
                </span>
              }
            />
          </RadioGroup>
        )}

        {urgent ? (
          <Alert severity="error">
            Các đơn giao từ ngày mai của nhà cung cấp này sẽ bị hủy. Vui lòng
            liên kết nhà cung cấp khác ngay hôm nay để bữa ăn ngày mai không bị
            gián đoạn. Nhà cung cấp không cần bấm xác nhận.
          </Alert>
        ) : (
          <Alert severity="warning">
            Hợp đồng vẫn dùng được đến hết ngày học cuối cùng của tuần này (tính
            cả hôm nay; gửi vào Thứ Sáu thì kết thúc ngay Thứ Sáu). Các đơn giao
            sau ngày đó sẽ bị hủy. Việc chấm dứt không cần {other} đồng ý;{" "}
            {other} sẽ nhận email và bấm &quot;Đã nhận thông báo&quot;.
          </Alert>
        )}
        {side === "SCHOOL" && (
          <p className={styles.note}>
            Sau khi gửi, nhân viên dinh dưỡng chọn nguyên liệu thay thế từ nhà
            cung cấp khác ở mục &quot;Chấm dứt hợp đồng&quot;. Nguyên liệu không
            có nguyên liệu thay thế: món dùng nó sẽ ngừng sử dụng khi hợp đồng
            kết thúc.
          </p>
        )}

        <TextField
          autoFocus
          fullWidth
          multiline
          minRows={3}
          label="Lý do"
          value={reason}
          onChange={event => setReason(event.target.value)}
          disabled={busy}
          slotProps={{ htmlInput: { maxLength: 4000 } }}
        />
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          Quay lại
        </Button>
        <Button
          variant="contained"
          color="error"
          disabled={busy || !reason.trim()}
          onClick={submit}
        >
          {busy
            ? "Đang gửi…"
            : urgent
              ? "Chấm dứt khẩn"
              : "Gửi yêu cầu hủy liên kết"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

RequestTerminationDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  contract: PropTypes.shape({ id: PropTypes.string, number: PropTypes.string }),
  partnerName: PropTypes.string,
  side: PropTypes.oneOf(["SCHOOL", "SUPPLIER"]).isRequired,
  canUrgent: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
}

export default RequestTerminationDialog
