import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Alert, Button, IconButton, InputAdornment, Skeleton, TextField } from "@mui/material"
import { ChevronLeft, ChevronRight, History, RotateCcw, Search, X } from "lucide-react"
import DateField from "src/components/DateField"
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

const WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"]
const pad = value => String(value).padStart(2, "0")
const dayKey = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** Tiêu đề nhóm theo ngày giờ máy người xem: "Hôm nay", "Hôm qua" hoặc thứ và ngày. */
function dayLabel(key) {
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  const [year, month, day] = key.split("-")
  const date = `${day}/${month}/${year}`
  if (key === dayKey(today)) return `Hôm nay · ${date}`
  if (key === dayKey(yesterday)) return `Hôm qua · ${date}`
  return `${WEEKDAYS[new Date(Number(year), Number(month) - 1, Number(day)).getDay()]} · ${date}`
}

/** Danh sách đã xếp mới nhất trước, nên gom liền kề là đủ. */
function groupByDay(items) {
  const groups = []
  for (const item of items) {
    const key = dayKey(new Date(item.occurredAt))
    const last = groups[groups.length - 1]
    if (last?.key === key) last.items.push(item)
    else groups.push({ key, items: [item] })
  }
  return groups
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

  const groups = useMemo(() => groupByDay(state.items), [state.items])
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
      <PageTitleBar
        icon={<History size={20} />}
        title="Nhật ký thao tác"
        actions={
          <Button
            size="small"
            variant="outlined"
            startIcon={<RotateCcw size={15} />}
            onClick={loadPage}
            disabled={state.loading}
          >
            Làm mới
          </Button>
        }
      />

      <section className="audit-logs__toolbar" aria-label="Tìm kiếm và lọc nhật ký">
        <ToolbarRow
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
                  endAdornment: search ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label="Xóa từ khóa"
                        onClick={() => setSearch("")}
                      >
                        <X size={14} />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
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
          <DateField label="Từ ngày" value={from} maxDate={to || undefined} onChange={changeFrom} />
          <DateField label="Đến ngày" value={to} minDate={from || undefined} onChange={changeTo} />
          {filtering && (
            <Button
              size="small"
              startIcon={<RotateCcw size={14} />}
              onClick={clear}
              className="audit-logs__clear"
            >
              Bỏ lọc
            </Button>
          )}
          {!state.loading && !state.error && (
            <span className="audit-logs__total">{state.total.toLocaleString("vi-VN")} thao tác</span>
          )}
        </div>
      </section>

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
        {state.loading && !state.items.length ? (
          <div className="audit-logs__day audit-logs__day--skeleton">
            {[0, 1, 2, 3].map(key => (
              <Skeleton key={key} variant="rounded" height={54} />
            ))}
          </div>
        ) : (
          groups.map(group => (
            <section key={group.key} className="audit-logs__day" aria-label={dayLabel(group.key)}>
              <h3 className="audit-logs__day-title">
                <strong>{dayLabel(group.key)}</strong>
                <span>{group.items.length} thao tác</span>
              </h3>
              <div className="audit-logs__rows">
                {group.items.map(item => (
                  <AuditLogRow key={item.id} entry={item} />
                ))}
              </div>
            </section>
          ))
        )}
        {!state.loading && !state.error && !state.items.length && (
          <div className="audit-logs__empty">
            <p>
              {filtering ? "Không có dòng nào khớp bộ lọc hiện tại." : "Chưa có thao tác nào được ghi nhận."}
            </p>
            {filtering && (
              <Button size="small" variant="outlined" onClick={clear}>
                Xóa bộ lọc
              </Button>
            )}
          </div>
        )}
      </div>

      {!state.loading && !state.error && state.total > 0 && (
        <nav className="audit-logs__pager" aria-label="Phân trang">
          <span className="audit-logs__pager-info">
            Trang <strong>{page}</strong> / {state.totalPages} · {state.total.toLocaleString("vi-VN")} thao tác
          </span>
          {state.totalPages > 1 && (
            <div className="audit-logs__pager-actions">
              <Button
                size="small"
                variant="outlined"
                startIcon={<ChevronLeft size={16} />}
                disabled={page === 1 || state.loading}
                onClick={() => setPage(value => value - 1)}
              >
                Trước
              </Button>
              <Button
                size="small"
                variant="outlined"
                endIcon={<ChevronRight size={16} />}
                disabled={page >= state.totalPages || state.loading}
                onClick={() => setPage(value => value + 1)}
              >
                Sau
              </Button>
            </div>
          )}
        </nav>
      )}
    </div>
  )
}
