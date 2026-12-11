import React, { useCallback, useEffect, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Button, InputAdornment, Skeleton, TextField } from "@mui/material"
import { ChevronLeft, ChevronRight, Search } from "lucide-react"
import notice from "src/components/Notice"
import { FilterPills, InlineSelect, PageTitleBar, ToolbarRow, listToolbarStyles } from "src/components/ListToolbar"
import RecordCorrectionService from "src/services/RecordCorrectionService"
import CorrectionRow from "./component/CorrectionRow"
import DecisionDialog from "./component/DecisionDialog"
import "./style.scss"

const STATUSES = [
  { id: "PENDING", label: "Chờ duyệt", empty: "Không có yêu cầu nào đang chờ duyệt." },
  { id: "APPROVED", label: "Đã duyệt", empty: "Chưa có điều chỉnh nào được duyệt." },
  { id: "REJECTED", label: "Đã từ chối", empty: "Chưa có yêu cầu nào bị từ chối." },
  { id: "WITHDRAWN", label: "Đã rút", empty: "Chưa có yêu cầu nào được rút." },
]
const SCHOOL_KIND_OPTIONS = [
  { value: "ALL", label: "Tất cả" },
  { value: "DELIVERY_INSPECTION", label: "Kiểm nhận" },
  { value: "RETAINED_SAMPLE", label: "Lưu mẫu" },
  { value: "MEAL_DISTRIBUTION", label: "Phân bổ" },
]
const SUPPLIER_KIND_OPTIONS = [
  { value: "DELIVERY_DECLARATION", label: "Khai báo giao hàng" },
]
const PAGE_SIZE = 15
const SEARCH_DELAY_MS = 350

const errorText = error => {
  if (error.status === 403) return "Tài khoản không có quyền xem hoặc duyệt điều chỉnh."
  return error.message || "Không tải được danh sách yêu cầu."
}

/**
 * Ban Giám hiệu (hoặc Quản trị Nhà cung cấp khi scope="supplier") duyệt yêu cầu điều chỉnh
 * dữ liệu đã niêm phong blockchain trong 2 ngày. Duyệt ghi giá trị mới và tạo bằng chứng
 * blockchain phiên bản mới; bằng chứng cũ giữ nguyên.
 */
export default function RecordCorrections({ scope = "school" }) {
  const isSupplier = scope === "supplier"
  const kindOptions = isSupplier ? SUPPLIER_KIND_OPTIONS : SCHOOL_KIND_OPTIONS
  const [status, setStatus] = useState("PENDING")
  const [kind, setKind] = useState(isSupplier ? "DELIVERY_DECLARATION" : "ALL")
  const [search, setSearch] = useState("")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ loading: true, items: [], total: 0, totalPages: 1, error: "" })
  const [counts, setCounts] = useState(null)
  const [dialog, setDialog] = useState({ type: null, correction: null })
  const [submitting, setSubmitting] = useState(false)
  const request = useRef(null)

  const loadPage = useCallback(async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setState(current => ({ ...current, loading: true, error: "" }))
    try {
      const { items, total, totalPages } = await RecordCorrectionService.list(
        { status, kind: kind === "ALL" ? undefined : kind, q: query, page, limit: PAGE_SIZE },
        { signal: controller.signal },
      )
      setState({ loading: false, items, total, totalPages, error: "" })
    } catch (error) {
      if (!controller.signal.aborted) setState(current => ({ ...current, loading: false, error: errorText(error) }))
    }
  }, [status, kind, query, page])

  const loadCounts = useCallback(async () => {
    try {
      setCounts((await RecordCorrectionService.summary()).byStatus)
    } catch {
      setCounts(null)
    }
  }, [])

  useEffect(() => {
    loadPage()
    return () => request.current?.abort()
  }, [loadPage])

  useEffect(() => {
    loadCounts()
  }, [loadCounts])

  // Gõ xong mới tìm; từ khóa đổi thì về trang 1.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [search])

  const changeStatus = value => {
    setStatus(value)
    setPage(1)
  }

  const changeKind = value => {
    setKind(value)
    setPage(1)
  }

  const reload = () => Promise.all([loadPage(), loadCounts()])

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
      await reload()
    } catch (error) {
      notice({
        msg: type === "approve" ? "Chưa duyệt được điều chỉnh" : "Chưa từ chối được yêu cầu",
        desc: error.message,
        isSuccess: false,
      })
      // Yêu cầu đã được người khác xử lý hoặc dữ liệu đã đổi: tải lại cho đúng trạng thái.
      if (error.status === 409) {
        closeDialog()
        await reload()
      }
    } finally {
      setSubmitting(false)
    }
  }

  const withdraw = async correction => {
    if (!correction || submitting) return
    setSubmitting(true)
    try {
      await RecordCorrectionService.withdraw(correction.id)
      notice({ msg: "Đã rút yêu cầu điều chỉnh" })
      await reload()
    } catch (error) {
      notice({ msg: "Chưa rút được yêu cầu", desc: error.message, isSuccess: false })
      if (error.status === 409) await reload()
    } finally {
      setSubmitting(false)
    }
  }

  const pills = STATUSES.map(item => ({
    id: item.id,
    label: item.label,
    count: counts ? counts[item.id] : undefined,
  }))
  const filtering = (!isSupplier && kind !== "ALL") || Boolean(query)
  const empty = filtering ? "Không có yêu cầu nào khớp bộ lọc." : STATUSES.find(item => item.id === status).empty

  return (
    <div className="record-corrections">
      <PageTitleBar title={isSupplier ? "Điều chỉnh khai báo giao hàng" : "Duyệt điều chỉnh dữ liệu"} />

      <ToolbarRow
        divider
        left={<FilterPills items={pills} value={status} onChange={changeStatus} ariaLabel="Trạng thái yêu cầu" />}
        right={
          <>
            <TextField
              size="small"
              placeholder="Tìm mã phiếu, người gửi, lô..."
              value={search}
              onChange={event => setSearch(event.target.value)}
              className={listToolbarStyles.search}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} />
                    </InputAdornment>
                  ),
                },
              }}
            />
            {!isSupplier && <InlineSelect name="Loại" value={kind} options={kindOptions} onChange={changeKind} />}
          </>
        }
      />

      {state.error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={reload}>
              Thử lại
            </Button>
          }
        >
          {state.error}
        </Alert>
      )}

      <div className="record-corrections__list">
        {state.loading && !state.items.length
          ? [0, 1, 2, 3].map(key => <Skeleton key={key} variant="rounded" height={72} />)
          : state.items.map(item => (
              <CorrectionRow
                key={item.id}
                correction={item}
                busy={submitting}
                onApprove={correction => setDialog({ type: "approve", correction })}
                onReject={correction => setDialog({ type: "reject", correction })}
                onWithdraw={withdraw}
              />
            ))}
        {!state.loading && !state.error && !state.items.length && <p className="record-corrections__empty">{empty}</p>}
      </div>

      {state.totalPages > 1 && (
        <nav className="record-corrections__pager" aria-label="Phân trang">
          <Button
            size="small"
            startIcon={<ChevronLeft size={16} />}
            disabled={page === 1 || state.loading}
            onClick={() => setPage(value => value - 1)}
          >
            Trước
          </Button>
          <span>
            Trang {page}/{state.totalPages} · {state.total} yêu cầu
          </span>
          <Button
            size="small"
            endIcon={<ChevronRight size={16} />}
            disabled={page >= state.totalPages || state.loading}
            onClick={() => setPage(value => value + 1)}
          >
            Sau
          </Button>
        </nav>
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

RecordCorrections.propTypes = {
  scope: PropTypes.oneOf(["school", "supplier"]),
}
