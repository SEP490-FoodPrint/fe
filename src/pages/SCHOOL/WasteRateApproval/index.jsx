import React, { useEffect, useState } from "react"
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Tab,
  Tabs,
  TextField,
} from "@mui/material"
import notice from "src/components/Notice"
import WasteRateRequestHistory from "src/components/WasteRateRequest/WasteRateRequestHistory"
import IngredientWasteRateService from "src/services/IngredientWasteRateService"
import "./style.scss"

const NOTE_MAX = 500

/**
 * Ban Giám hiệu duyệt đề xuất đổi tỷ lệ hao hụt của bếp và xem lịch sử ai đổi, lúc nào (TASK-30).
 * Duyệt cả đề xuất; nguyên liệu đang khoá sẽ áp dụng khi ngày dùng nguyên liệu phân bổ xong.
 */
export default function WasteRateApproval() {
  const [tab, setTab] = useState("PENDING")
  const [pendingCount, setPendingCount] = useState(0)
  const [reloadKey, setReloadKey] = useState(0)
  const [dialog, setDialog] = useState({ type: null, request: null })
  const [note, setNote] = useState("")
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    IngredientWasteRateService.listRequests({ limit: 1 })
      .then(result => {
        if (active) setPendingCount(result.pendingCount)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [reloadKey])

  const open = (type, request) => {
    setNote("")
    setError("")
    setDialog({ type, request })
  }
  const close = () => setDialog({ type: null, request: null })
  const isReject = dialog.type === "reject"

  const confirm = async () => {
    if (submitting || !dialog.request) return
    const value = note.trim()
    if (isReject && !value) return setError("Nhập lý do để bếp biết cần làm gì.")
    if (value.length > NOTE_MAX) return setError(`Tối đa ${NOTE_MAX} ký tự.`)
    setSubmitting(true)
    try {
      if (isReject) {
        await IngredientWasteRateService.rejectRequest(dialog.request.id, value)
        notice({ msg: "Đã từ chối đề xuất" })
      } else {
        const result = await IngredientWasteRateService.approveRequest(
          dialog.request.id,
          value,
        )
        const waiting = result.items.filter(item => item.applyStatus === "WAITING").length
        notice({
          msg: "Đã duyệt đề xuất",
          desc: waiting
            ? `${waiting} nguyên liệu đang khoá, sẽ áp dụng khi ngày dùng nguyên liệu phân bổ xong.`
            : "Tỷ lệ mới đã được áp dụng.",
        })
      }
      close()
      setReloadKey(value => value + 1)
    } catch (failure) {
      setError(failure?.response?.data?.message || "Không xử lý được đề xuất.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="waste-rate-approval">
      <header>
        <h1 className="waste-rate-approval__title">Duyệt tỷ lệ hao hụt</h1>
        <p className="waste-rate-approval__intro">
          Bếp đề xuất đổi tỷ lệ hao hụt nguyên liệu. Tỷ lệ chỉ đổi sau khi Ban
          Giám hiệu duyệt; nguyên liệu đang dùng trong quy trình suất ăn giữ số
          cũ tới khi ngày đó phân bổ xong.
        </p>
      </header>
      <Tabs value={tab} onChange={(_, next) => setTab(next)}>
        <Tab
          value="PENDING"
          label={pendingCount ? `Chờ duyệt (${pendingCount})` : "Chờ duyệt"}
        />
        <Tab value="ALL" label="Lịch sử" />
      </Tabs>
      <WasteRateRequestHistory
        key={tab}
        status={tab === "PENDING" ? "PENDING" : undefined}
        reloadKey={reloadKey}
        emptyText={
          tab === "PENDING"
            ? "Không có đề xuất nào đang chờ duyệt."
            : "Chưa có đề xuất nào."
        }
        renderActions={request =>
          request.status === "PENDING" ? (
            <>
              <Button color="error" onClick={() => open("reject", request)}>
                Từ chối
              </Button>
              <Button variant="contained" onClick={() => open("approve", request)}>
                Duyệt
              </Button>
            </>
          ) : null
        }
      />
      <Dialog
        open={Boolean(dialog.type)}
        onClose={submitting ? undefined : close}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{isReject ? "Từ chối đề xuất" : "Duyệt đề xuất"}</DialogTitle>
        <DialogContent>
          <p>
            {dialog.request?.items.length || 0} nguyên liệu · đề xuất của{" "}
            {dialog.request?.requestedBy.fullName}
          </p>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label={isReject ? "Lý do từ chối" : "Ghi chú (không bắt buộc)"}
            value={note}
            error={Boolean(error)}
            helperText={error || `${note.trim().length}/${NOTE_MAX}`}
            onChange={event => {
              setNote(event.target.value)
              if (error) setError("")
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={close} disabled={submitting}>
            Huỷ
          </Button>
          <Button
            variant="contained"
            color={isReject ? "error" : "primary"}
            onClick={confirm}
            disabled={submitting}
          >
            {isReject ? "Từ chối" : "Duyệt"}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
