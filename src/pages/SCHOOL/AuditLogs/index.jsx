import React, { useCallback, useEffect, useRef, useState } from "react"
import { Alert, Button, InputAdornment, Skeleton, TextField } from "@mui/material"
import { ChevronLeft, ChevronRight, Search } from "lucide-react"
import { InlineSelect, PageTitleBar, ToolbarRow, listToolbarStyles } from "src/components/ListToolbar"
import AuditLogService from "src/services/AuditLogService"
import AuditLogRow from "./component/AuditLogRow"
import "./style.scss"

const ALL = "ALL"
const PAGE_SIZE = 20
const SEARCH_DELAY_MS = 350

const errorText = error => {
  if (error.status === 403) return "Tài khoản không có quyền xem nhật ký thao tác."
  return error.message || "Không tải được nhật ký."
}

const withAll = options => [{ value: ALL, label: "Tất cả" }, ...options]
const pick = value => (value === ALL ? undefined : value)

/**
 * Quản trị trường xem ai đã làm gì, lúc nào và giá trị trước/sau (be/specs/audit-log-management, BC-07).
 * Chỉ xem: nhật ký không sửa hay xoá được.
 */
export default function AuditLogs() {
  const [filters, setFilters] = useState({ actions: [], entityTypes: [], actors: [] })
  const [action, setAction] = useState(ALL)
  const [entityType, setEntityType] = useState(ALL)
  const [actor, setActor] = useState(ALL)
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [search, setSearch] = useState("")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ loading: true, items: [], total: 0, totalPages: 1, error: "" })
  const request = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    AuditLogService.filters({ signal: controller.signal })
      .then(setFilters)
      .catch(() => {})
    return () => controller.abort()
  }, [])

  const loadPage = useCallback(async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setState(current => ({ ...current, loading: true, error: "" }))
    try {
      const result = await AuditLogService.list(
        {
          action: pick(action),
          entityType: pick(entityType),
          actorUserId: pick(actor),
          q: query,
          from: from || undefined,
          to: to || undefined,
          page,
          limit: PAGE_SIZE,
        },
        { signal: controller.signal },
      )
      setState({ loading: false, ...result, error: "" })
    } catch (error) {
      if (!controller.signal.aborted) setState(current => ({ ...current, loading: false, error: errorText(error) }))
    }
  }, [action, entityType, actor, query, from, to, page])

  useEffect(() => {
    loadPage()
    return () => request.current?.abort()
  }, [loadPage])

  // Gõ xong mới tìm; từ khóa đổi thì về trang 1.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [search])

  const change = setter => value => {
    setter(value)
    setPage(1)
  }

  // Khoảng ngày luôn đúng chiều: chọn "đến" trước "từ" thì đổi luôn "từ".
  const changeFrom = value => {
    setFrom(value)
    if (value && to && value > to) setTo(value)
    setPage(1)
  }
  const changeTo = value => {
    setTo(value)
    if (value && from && value < from) setFrom(value)
    setPage(1)
  }

  const filtering = action !== ALL || entityType !== ALL || actor !== ALL || Boolean(query || from || to)
  const clear = () => {
    setAction(ALL)
    setEntityType(ALL)
    setActor(ALL)
    setFrom("")
    setTo("")
    setSearch("")
    setQuery("")
    setPage(1)
  }

  return (
    <div className="audit-logs">
      <PageTitleBar title="Nhật ký thao tác" />

      <ToolbarRow
        divider
        left={
          <TextField
            size="small"
            placeholder="Tìm nội dung, mã, lý do, người làm..."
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
        }
        right={
          <>
            <InlineSelect
              name="Hành động"
              value={action}
              options={withAll(filters.actions)}
              onChange={change(setAction)}
            />
            <InlineSelect
              name="Đối tượng"
              value={entityType}
              options={withAll(filters.entityTypes)}
              onChange={change(setEntityType)}
            />
            <InlineSelect
              name="Người làm"
              value={actor}
              options={withAll(filters.actors.map(item => ({ value: item.id, label: item.fullName })))}
              onChange={change(setActor)}
            />
          </>
        }
      />

      <div className="audit-logs__dates">
        <TextField
          size="small"
          type="date"
          label="Từ ngày"
          value={from}
          onChange={event => changeFrom(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          size="small"
          type="date"
          label="Đến ngày"
          value={to}
          onChange={event => changeTo(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        {filtering && (
          <Button size="small" onClick={clear}>
            Bỏ lọc
          </Button>
        )}
        {!state.loading && !state.error && <span className="audit-logs__total">{state.total} dòng</span>}
      </div>

      {state.error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={loadPage}>
              Thử lại
            </Button>
          }
        >
          {state.error}
        </Alert>
      )}

      <div className="audit-logs__list">
        {state.loading && !state.items.length
          ? [0, 1, 2, 3].map(key => <Skeleton key={key} variant="rounded" height={64} />)
          : state.items.map(item => <AuditLogRow key={item.id} entry={item} />)}
        {!state.loading && !state.error && !state.items.length && (
          <p className="audit-logs__empty">
            {filtering ? "Không có dòng nào khớp bộ lọc." : "Chưa có thao tác nào được ghi nhận."}
          </p>
        )}
      </div>

      {state.totalPages > 1 && (
        <nav className="audit-logs__pager" aria-label="Phân trang">
          <Button
            size="small"
            startIcon={<ChevronLeft size={16} />}
            disabled={page === 1 || state.loading}
            onClick={() => setPage(value => value - 1)}
          >
            Trước
          </Button>
          <span>
            Trang {page}/{state.totalPages}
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
    </div>
  )
}
