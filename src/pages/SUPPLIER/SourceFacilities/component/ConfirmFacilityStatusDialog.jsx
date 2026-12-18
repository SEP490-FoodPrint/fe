import React from "react"
import PropTypes from "prop-types"
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material"
import { PauseCircleOutlined, PlayCircleOutlined } from "@mui/icons-material"
import styles from "./ConfirmFacilityStatusDialog.module.scss"

function ConfirmFacilityStatusDialog({
  open,
  facility,
  activating,
  submitting = false,
  onClose,
  onConfirm,
}) {
  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      aria-labelledby="confirm-facility-status-dialog-title"
    >
      <DialogTitle
        id="confirm-facility-status-dialog-title"
        className={styles.dialogTitle}
      >
        {activating ? (
          <PlayCircleOutlined color="primary" />
        ) : (
          <PauseCircleOutlined className={styles.warningIcon} />
        )}
        <span>
          {activating
            ? "Cho cơ sở nguồn cung hoạt động lại"
            : "Dừng hoạt động cơ sở nguồn cung"}
        </span>
      </DialogTitle>
      <DialogContent className={styles.dialogContent}>
        <p className={styles.message}>
          Bạn có chắc muốn chuyển cơ sở{" "}
          <strong>{facility?.name || "này"}</strong>
          {facility?.facilityCode ? ` (${facility.facilityCode})` : ""} sang trạng
          thái{" "}
          <strong>{activating ? "Đang hoạt động" : "Ngừng hoạt động"}</strong>{" "}
          không?
        </p>
        {!activating && (
          <p className={styles.hint}>
            Sau khi dừng hoạt động, cơ sở sẽ không được sử dụng cho các lô nguyên
            liệu mới.
          </p>
        )}
      </DialogContent>
      <DialogActions className={styles.dialogActions}>
        <Button
          type="button"
          variant="outlined"
          color="primary"
          onClick={onClose}
          disabled={submitting}
        >
          Hủy
        </Button>
        <Button
          type="button"
          variant="contained"
          color={activating ? "primary" : "warning"}
          onClick={onConfirm}
          disabled={submitting}
          startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : null}
        >
          {submitting ? "Đang xử lý..." : activating ? "Xác nhận" : "Xác nhận dừng"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

ConfirmFacilityStatusDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  facility: PropTypes.shape({
    id: PropTypes.string,
    name: PropTypes.string,
    facilityCode: PropTypes.string,
  }),
  submitting: PropTypes.bool,
  activating: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
}

export default ConfirmFacilityStatusDialog
