import React from "react"
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material"
import { Trash2 } from "lucide-react"

/**
 * Hộp thoại xác nhận xóa thực đơn bản nháp (dùng chung cho Danh sách, Chi tiết và Soạn thảo).
 */
export default function ConfirmDeleteDraftModal({
  open,
  menuTitle = "bản nháp thực đơn",
  targetScope = "",
  deleting = false,
  error = "",
  onClose,
  onConfirm,
}) {
  return (
    <Dialog
      open={Boolean(open)}
      onClose={deleting ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      aria-labelledby="confirm-delete-draft-title"
    >
      <DialogTitle
        id="confirm-delete-draft-title"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.25,
          color: "#b91c1c",
          fontWeight: 700,
          fontSize: "1.05rem",
        }}
      >
        <Trash2 size={20} aria-hidden="true" />
        <span>Xác nhận xóa bản nháp thực đơn</span>
      </DialogTitle>

      <DialogContent>
        {error ? (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        ) : null}

        <DialogContentText sx={{ color: "#334155", fontSize: "0.92rem", lineHeight: 1.6 }}>
          Bạn có chắc chắn muốn xóa <strong>{menuTitle}</strong>
          {targetScope ? (
            <>
              {" "}
              (<strong>{targetScope}</strong>)
            </>
          ) : null}{" "}
          không? Toàn bộ các ngày, món ăn và gia vị đã lưu trong bản nháp này sẽ bị xóa vĩnh viễn và không thể khôi phục.
        </DialogContentText>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.25, gap: 1 }}>
        <Button onClick={onClose} disabled={deleting} color="inherit" sx={{ textTransform: "none" }}>
          Hủy bỏ
        </Button>
        <Button
          onClick={onConfirm}
          disabled={deleting}
          color="error"
          variant="contained"
          disableElevation
          startIcon={<Trash2 size={16} aria-hidden="true" />}
          sx={{ textTransform: "none", fontWeight: 600 }}
        >
          {deleting ? "Đang xóa..." : "Xác nhận xóa"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
