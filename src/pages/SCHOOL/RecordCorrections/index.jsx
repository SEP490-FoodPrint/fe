import React, { useCallback, useEffect, useRef, useState } from "react"
import { Alert, Button, Skeleton, Tab, Tabs } from "@mui/material"
import { ClipboardCheck } from "lucide-react"
import notice from "src/components/Notice"
import RecordCorrectionService from "src/services/RecordCorrectionService"
import CorrectionCard from "./component/CorrectionCard"
import DecisionDialog from "./component/DecisionDialog"
import "./style.scss"

const TABS = [
  { status: "PENDING", label: "Chờ duyệt", empty: "Không có yêu cầu nào đang chờ duyệt." },
  { status: "APPROVED", label: "Đã duyệt", empty: "Chưa có điều chỉnh nào được duyệt." },
  { status: "REJECTED", label: "Đã từ chối", empty: "Chưa có yêu cầu nào bị từ chối." },
]
const PAGE_SIZE = 20

const errorText = error => {
  if (error.status === 403) return "Tài khoản không có quyền duyệt điều chỉnh."
  return error.message || "Không tải được danh sách yêu cầu."
}

/**
 * Ban Giám hiệu duyệt yêu cầu điều chỉnh kiểm nhận và mẻ nấu đã niêm phong
 * (be/specs/blockchain-correction-workflow). Duyệt ghi giá trị mới và tạo bằng chứng
 * blockchain phiên bản mới; bằng chứng cũ giữ nguyên.
 */
export default function RecordCorrections() {
  const [tab, setTab] = useState(0)
  const [state, setState] = useState({ loading: true, items: [], hasNext: false, page: 1, error: "" })
  const [pendingCount, setPendingCount] = useState(null)
  const [dialog, setDialog] = useState({ type: null, correction: null })
  const [submitting, setSubmitting] = useState(false)
  const request = useRef(null)

  const load = useCallback(
    async (page = 1) => {
      request.current?.abort()
      const controller = new AbortController()
      request.current = controller
      setState(current => ({ ...current, loading: true, error: "" }))
      try {
        const { items, hasNext } = await RecordCorrectionService.list(
          { status: TABS[tab].status, page, limit: PAGE_SIZE },
          { signal: controller.signal },
        )
        setState(current => ({
          loading: false,
          items: page === 1 ? items : [...current.items, ...items],
          hasNext,
          page,
          error: "",
        }))
        if (TABS[tab].status === "PENDING" && page === 1) setPendingCount(hasNext ? `${PAGE_SIZE}+` : items.length)
      } catch (error) {
        if (!controller.signal.aborted) setState(current => ({ ...current, loading: false, error: errorText(error) }))
      }
    },
    [tab],
  )

  useEffect(() => {
    load(1)
    return () => request.current?.abort()
  }, [load])

  const closeDialog = () => setDialog({ type: null, correction: null })

  const decide = async note => {
    const { type, correction } = dialog
    if (!correction || submitting) return
    setSubmitting(true)
    try {
      if (type === "approve") await RecordCorrectionService.approve(correction.id)
      else await RecordCorrectionService.reject(correction.id, note)
      notice({ msg: type === "approve" ? "Đã duyệt điều chỉnh" : "Đã từ chối yêu cầu điều chỉnh" })
      closeDialog()
      await load(1)
    } catch (error) {
      notice({
        msg: type === "approve" ? "Chưa duyệt được điều chỉnh" : "Chưa từ chối được yêu cầu",
        desc: error.message,
        isSuccess: false,
      })
      // Yêu cầu đã được người khác xử lý hoặc dữ liệu đã đổi: tải lại cho đúng trạng thái.
      if (error.status === 409) {
        closeDialog()
        await load(1)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const current = TABS[tab]

  return (
    <div className="record-corrections">
      <header className="record-corrections__header">
        <span className="record-corrections__icon">
          <ClipboardCheck size={22} />
        </span>
        <div>
          <h1 className="record-corrections__title">Duyệt điều chỉnh dữ liệu</h1>
          <p className="record-corrections__subtitle">Kiểm nhận và mẻ nấu đã niêm phong blockchain</p>
        </div>
      </header>

      <Tabs value={tab} onChange={(_event, value) => setTab(value)} className="record-corrections__tabs">
        {TABS.map((item, index) => (
          <Tab
            key={item.status}
            value={index}
            label={item.status === "PENDING" && pendingCount ? `${item.label} (${pendingCount})` : item.label}
          />
        ))}
      </Tabs>

      {state.error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => load(1)}>
              Thử lại
            </Button>
          }
        >
          {state.error}
        </Alert>
      )}

      <section className="record-corrections__list">
        {state.loading && state.page === 1 && !state.items.length
          ? [0, 1].map(key => <Skeleton key={key} variant="rounded" height={180} />)
          : state.items.map(item => (
              <CorrectionCard
                key={item.id}
                correction={item}
                busy={submitting}
                onApprove={correction => setDialog({ type: "approve", correction })}
                onReject={correction => setDialog({ type: "reject", correction })}
              />
            ))}
        {!state.loading && !state.error && !state.items.length && (
          <p className="record-corrections__empty">{current.empty}</p>
        )}
      </section>

      {state.hasNext && (
        <Button className="record-corrections__more" disabled={state.loading} onClick={() => load(state.page + 1)}>
          Xem thêm
        </Button>
      )}

      <DecisionDialog
        type={dialog.type}
        correction={dialog.correction}
        submitting={submitting}
        onClose={closeDialog}
        onConfirm={decide}
      />
    </div>
  )
}
