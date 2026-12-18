import React, { useContext, useEffect, useMemo, useState } from "react"
import { generatePath, Link, useNavigate, useParams } from "react-router-dom"
import {
  Alert,
  Button,
  InputAdornment,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
} from "@mui/material"
import { ChevronRight, MessageSquareText, PlusCircle, RotateCcw, Search } from "lucide-react"
import DateField from "src/components/DateField"
import {
  EscalationAuthoritySection,
  formatTicketCode,
  normalizeTicketFields,
  parseApiError,
  REQUESTER_STATUS_OPTIONS,
  TicketDetailView,
  TicketStatusBadge,
} from "src/components/ComplaintThread"
import {
  FilterPills,
  InlineSelect,
  listToolbarStyles,
  PageTitleBar,
  ToolbarRow,
} from "src/components/ListToolbar"
import notice from "src/components/Notice"
import { ROLES } from "src/constants/roles"
import { StoreContext } from "src/contexts"
import useSchoolMeals from "src/hooks/useSchoolMeals"
import ROUTER from "src/router/ROUTER"
import AuthorityComplaintService from "src/services/AuthorityComplaintService"
import ComplaintService from "src/services/ComplaintService"
import { mealLabel } from "src/utils/schoolMeals"
import ComplaintDrawer from "./component/ComplaintDrawer"
import {
  complaintTypes,
  formatMealDate,
  formatTimestamp,
} from "./labels"
import styles from "./MealComplaints.module.scss"

const SKELETON_ROWS = [0, 1, 2, 3, 4]
const PAGE_LIMIT = 15

export default function MealComplaints() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isDetailView = Boolean(id)

  const { userStore } = useContext(StoreContext) || {}
  const isTeacher = userStore?.user?.role === ROLES.HOMEROOM_TEACHER
  const { meals: schoolMeals } = useSchoolMeals()

  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    complaintType: "",
    from: "",
    to: "",
  })
  const [appliedSearch, setAppliedSearch] = useState("")
  const [result, setResult] = useState(null)
  const [loadingList, setLoadingList] = useState(false)
  const [listError, setListError] = useState("")
  const [listReloadTick, setListReloadTick] = useState(0)
  const [showForm, setShowForm] = useState(false)

  const [detailTicket, setDetailTicket] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [detailError, setDetailError] = useState(null)
  const [detailReloadTick, setDetailReloadTick] = useState(0)

  const statusPills = useMemo(
    () =>
      REQUESTER_STATUS_OPTIONS.map(opt => ({
        id: opt.value || "ALL",
        label: opt.value ? opt.label : "Tất cả",
      })),
    [],
  )

  const typeOptions = useMemo(
    () => [
      { value: "ALL", label: "Tất cả" },
      ...Object.entries(complaintTypes).map(([key, label]) => ({
        value: key,
        label,
      })),
    ],
    [],
  )

  // Tìm kiếm tự động nhẹ khi gõ (debounce) hoặc nhấn Enter
  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(prev => {
        if (prev !== filters.search) {
          setPage(1)
          return filters.search
        }
        return prev
      })
    }, 300)
    return () => clearTimeout(timer)
  }, [filters.search])

  // Tải danh sách
  useEffect(() => {
    if (isDetailView) return undefined
    const controller = new AbortController()
    setLoadingList(true)
    setListError("")

    const params = {
      page,
      limit: PAGE_LIMIT,
      status: filters.status || undefined,
      complaintType: filters.complaintType || undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
      search: appliedSearch.trim() || undefined,
    }

    ComplaintService.list(params, controller.signal)
      .then(({ data }) => {
        if (controller.signal.aborted) return
        const items = Array.isArray(data?.items)
          ? data.items.map(normalizeTicketFields)
          : []
        setResult({
          items,
          pagination: {
            page: Number(data?.pagination?.page) || page,
            limit: Number(data?.pagination?.limit) || PAGE_LIMIT,
            hasNext: Boolean(data?.pagination?.hasNext),
          },
        })
      })
      .catch(failure => {
        if (failure?.name === "CanceledError" || controller.signal.aborted) {
          return
        }
        setListError(
          parseApiError(failure, "Không tải được danh sách khiếu nại.").message,
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingList(false)
      })

    return () => controller.abort()
  }, [
    isDetailView,
    page,
    filters.status,
    filters.complaintType,
    filters.from,
    filters.to,
    appliedSearch,
    listReloadTick,
  ])

  // Tải chi tiết
  useEffect(() => {
    if (!isDetailView || !id) {
      setDetailTicket(null)
      setDetailError(null)
      return undefined
    }
    const controller = new AbortController()
    setLoadingDetail(true)
    setDetailError(null)

    ComplaintService.detail(id, controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setDetailTicket(normalizeTicketFields(data))
        }
      })
      .catch(failure => {
        if (failure?.name === "CanceledError" || controller.signal.aborted) {
          return
        }
        setDetailTicket(null)
        setDetailError(
          parseApiError(failure, "Không thể tải chi tiết khiếu nại bữa ăn."),
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDetail(false)
      })

    return () => controller.abort()
  }, [isDetailView, id, detailReloadTick])

  const handleCreated = () => {
    setShowForm(false)
    setPage(1)
    setFilters({ search: "", status: "", complaintType: "", from: "", to: "" })
    setAppliedSearch("")
    setListReloadTick(prev => prev + 1)
    notice({ msg: "Đã gửi khiếu nại bữa ăn", isSuccess: true })
  }

  const handleResetFilters = () => {
    setFilters({ search: "", status: "", complaintType: "", from: "", to: "" })
    setAppliedSearch("")
    setPage(1)
  }

  const hasActiveFilters = Boolean(
    appliedSearch.trim() ||
      filters.status ||
      filters.complaintType ||
      filters.from ||
      filters.to,
  )

  if (isDetailView) {
    const mealText = detailTicket?.meal
      ? [
          mealLabel(
            detailTicket.meal.mealType,
            schoolMeals,
            detailTicket.meal.mealName,
          ),
          formatMealDate(detailTicket.meal.mealDate),
        ]
          .filter(v => v && v !== "—")
          .join(" · ") || "Không gắn bữa ăn cụ thể"
      : "Không gắn bữa ăn cụ thể"

    const metaItems = detailTicket
      ? [
          ...(detailTicket.meal?.className
            ? [
                {
                  label: "Lớp",
                  value: detailTicket.meal.className,
                },
              ]
            : []),
          {
            label: "Bữa ăn",
            value: mealText,
          },
          {
            label: "Loại khiếu nại",
            value:
              complaintTypes[detailTicket.complaintType] ||
              detailTicket.complaintType ||
              "—",
            chip: true,
          },
        ]
      : []

    const escalated = detailTicket?.escalatedAuthorityComplaint
    const isEscalated = Boolean(
      detailTicket?.closeReason === "ESCALATED" || escalated,
    )

    return (
      <TicketDetailView
        ticket={detailTicket}
        loading={loadingDetail}
        error={detailError}
        backLabel="Quay lại danh sách khiếu nại bữa ăn"
        onBack={() => navigate(ROUTER.SCHOOL_MEAL_COMPLAINTS)}
        onReload={() => setDetailReloadTick(prev => prev + 1)}
        metaItems={metaItems}
        escalated={isEscalated}
        threadTitle={
          isEscalated ? "Trao đổi với Ban Giám hiệu" : "Đoạn trò chuyện"
        }
        afterThread={
          escalated?.id ? (
            <EscalationAuthoritySection
              authorityComplaintId={escalated.id}
              fallbackCode={escalated.code}
            />
          ) : null
        }
        onComment={async (content, files) => {
          const { data } = await ComplaintService.comment(id, content, files)
          setDetailTicket(normalizeTicketFields(data))
        }}
        onSatisfy={async () => {
          const { data } = await ComplaintService.satisfy(id)
          setDetailTicket(normalizeTicketFields(data))
        }}
        onReopen={async reason => {
          const { data } = await ComplaintService.reopen(id, reason)
          setDetailTicket(normalizeTicketFields(data))
        }}
        onEscalate={async (reason, files) => {
          await AuthorityComplaintService.escalate({
            mealComplaintId: id,
            reason,
            files,
          })
          notice({
            msg: "Đã chuyển khiếu nại đến Cơ quan ATTP",
            isSuccess: true,
          })
          setDetailReloadTick(prev => prev + 1)
        }}
      />
    )
  }

  const items = result?.items || []
  const pagination = result?.pagination || {
    page,
    limit: PAGE_LIMIT,
    hasNext: false,
  }

  return (
    <div className={styles.pageContainer}>
      <PageTitleBar
        icon={<MessageSquareText size={20} />}
        title="Khiếu Nại Bữa Ăn"
        actions={
          <Button
            variant="contained"
            disableElevation
            startIcon={<PlusCircle size={16} />}
            onClick={() => setShowForm(true)}
          >
            Gửi khiếu nại
          </Button>
        }
      />

      <ToolbarRow
        left={
          <FilterPills
            ariaLabel="Lọc theo trạng thái"
            value={filters.status || "ALL"}
            onChange={value => {
              setFilters(prev => ({
                ...prev,
                status: value === "ALL" ? "" : value,
              }))
              setPage(1)
            }}
            items={statusPills}
          />
        }
        right={
          <>
            <TextField
              size="small"
              className={listToolbarStyles.search}
              placeholder="Tìm mã phiếu, tiêu đề..."
              value={filters.search}
              slotProps={{
                htmlInput: { maxLength: 120 },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} color="#94a3b8" />
                    </InputAdornment>
                  ),
                },
              }}
              onChange={event =>
                setFilters(prev => ({ ...prev, search: event.target.value }))
              }
              onKeyDown={event => {
                if (event.key === "Enter") {
                  setPage(1)
                  setAppliedSearch(filters.search)
                }
              }}
            />

            <InlineSelect
              name="Loại"
              value={filters.complaintType || "ALL"}
              options={typeOptions}
              onChange={value => {
                setFilters(prev => ({
                  ...prev,
                  complaintType: value === "ALL" ? "" : value,
                }))
                setPage(1)
              }}
            />

            <DateField
              label="Từ ngày"
              className={styles.dateField}
              value={filters.from}
              maxDate={filters.to || undefined}
              onChange={value => {
                setFilters(prev => ({ ...prev, from: value }))
                setPage(1)
              }}
            />

            <DateField
              label="Đến ngày"
              className={styles.dateField}
              value={filters.to}
              minDate={filters.from || undefined}
              onChange={value => {
                setFilters(prev => ({ ...prev, to: value }))
                setPage(1)
              }}
            />

            {hasActiveFilters && (
              <Button
                variant="text"
                size="small"
                className={styles.resetBtn}
                startIcon={<RotateCcw size={14} />}
                onClick={handleResetFilters}
              >
                Xóa lọc
              </Button>
            )}
          </>
        }
      />

      {loadingList && !result ? (
        <div
          className={styles.skeletonSurface}
          role="status"
          aria-label="Đang tải danh sách khiếu nại"
        >
          {SKELETON_ROWS.map(key => (
            <div key={key} className={styles.skeletonRow}>
              <div className={styles.skeletonBar} />
              <div className={styles.skeletonBar} />
              <div className={styles.skeletonBar} />
              <div className={styles.skeletonBar} />
            </div>
          ))}
        </div>
      ) : listError ? (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              onClick={() => setListReloadTick(prev => prev + 1)}
            >
              Thử lại
            </Button>
          }
        >
          {listError}
        </Alert>
      ) : items.length === 0 ? (
        <div className={styles.emptySurface}>
          <p className={styles.emptyTitle}>
            {hasActiveFilters
              ? "Không có khiếu nại nào phù hợp với bộ lọc"
              : "Chưa có khiếu nại bữa ăn nào"}
          </p>
          <p className={styles.emptyHint}>
            {hasActiveFilters
              ? "Thử thay đổi từ khoá hoặc xoá bộ lọc để xem lại toàn bộ."
              : "Bấm Gửi khiếu nại ở góc trên khi cần phản ánh chất lượng bữa ăn tới Ban Giám hiệu."}
          </p>
        </div>
      ) : (
        <div className={styles.surface}>
          <TableContainer className={styles.tableWrap}>
            <Table
              className={listToolbarStyles.dataTable}
              aria-label="Danh sách khiếu nại bữa ăn"
            >
              <TableHead className={styles.tableHead}>
                <TableRow>
                  <TableCell>Mã phiếu</TableCell>
                  <TableCell>Tiêu đề &amp; Nội dung</TableCell>
                  <TableCell>Bữa ăn</TableCell>
                  <TableCell>Trạng thái</TableCell>
                  <TableCell>Thời gian gửi</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map(item => {
                  const detailUrl = generatePath(
                    ROUTER.SCHOOL_MEAL_COMPLAINT_DETAIL,
                    { id: item.id },
                  )
                  const esc = item.escalatedAuthorityComplaint
                  const isRowEscalated = Boolean(
                    item.closeReason === "ESCALATED" || esc,
                  )
                  return (
                    <TableRow
                      key={item.id}
                      className={styles.tableRow}
                      onClick={event => {
                        if (event.target.closest("a, button")) return
                        navigate(detailUrl)
                      }}
                    >
                      <TableCell>
                        <span className={styles.codeChip}>
                          {formatTicketCode(item.code)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Link to={detailUrl} className={styles.primaryLink}>
                          {item.title || complaintTypes[item.complaintType]}
                        </Link>
                        <span className={styles.preview}>
                          {item.description}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className={styles.mealMain}>
                          {item.meal
                            ? [
                                !isTeacher ? item.meal.className : null,
                                mealLabel(
                                  item.meal.mealType,
                                  schoolMeals,
                                  item.meal.mealName,
                                ),
                              ]
                                .filter(Boolean)
                                .join(" · ") || "—"
                            : "Không gắn bữa ăn cụ thể"}
                        </div>
                        <span className={styles.subLine}>
                          {[
                            item.meal?.mealDate
                              ? formatMealDate(item.meal.mealDate)
                              : null,
                            complaintTypes[item.complaintType] ||
                              item.complaintType,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className={styles.statusCell}>
                          <TicketStatusBadge
                            status={item.displayStatus}
                            hasNewMessage={item.hasNewMessage}
                            escalated={isRowEscalated}
                            size="sm"
                          />
                          {esc?.code ? (
                            <span className={styles.subLine}>
                              Hồ sơ ATTP: {formatTicketCode(esc.code)}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className={styles.timeCell}>
                        {formatTimestamp(item.submittedAt)}
                      </TableCell>
                      <TableCell align="right" className={styles.actionCell}>
                        <Tooltip title="Xem chi tiết">
                          <Link
                            to={detailUrl}
                            className={styles.detailLink}
                            aria-label="Xem chi tiết"
                          >
                            <ChevronRight size={18} />
                          </Link>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>

          <div className={styles.mobileList}>
            {items.map(item => {
              const detailUrl = generatePath(
                ROUTER.SCHOOL_MEAL_COMPLAINT_DETAIL,
                { id: item.id },
              )
              const isRowEscalated = Boolean(
                item.closeReason === "ESCALATED" ||
                  item.escalatedAuthorityComplaint,
              )
              return (
                <Link
                  key={item.id}
                  to={detailUrl}
                  className={styles.mobileCard}
                >
                  <div className={styles.mobileTop}>
                    <span className={styles.codeChip}>
                      {formatTicketCode(item.code)}
                    </span>
                    <TicketStatusBadge
                      status={item.displayStatus}
                      hasNewMessage={item.hasNewMessage}
                      escalated={isRowEscalated}
                      size="sm"
                    />
                  </div>
                  <div className={styles.mobileTitle}>
                    {item.title || complaintTypes[item.complaintType]}
                  </div>
                  <div className={styles.mobileMeta}>
                    {item.meal
                      ? [
                          !isTeacher ? item.meal.className : null,
                          mealLabel(
                            item.meal.mealType,
                            schoolMeals,
                            item.meal.mealName,
                          ),
                          item.meal.mealDate
                            ? formatMealDate(item.meal.mealDate)
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : "Không gắn bữa ăn cụ thể"}
                  </div>
                  <div className={styles.mobileMeta}>
                    Gửi lúc {formatTimestamp(item.submittedAt)}
                  </div>
                </Link>
              )
            })}
          </div>

          <div className={styles.paginationFooter}>
            <span className={styles.paginationInfo}>
              Trang {pagination.page} · Hiển thị {items.length} khiếu nại
            </span>
            <div className={styles.paginationActions}>
              <Button
                variant="outlined"
                size="small"
                disabled={pagination.page <= 1 || loadingList}
                onClick={() => setPage(prev => Math.max(1, prev - 1))}
              >
                Trước
              </Button>
              <Button
                variant="outlined"
                size="small"
                disabled={!pagination.hasNext || loadingList}
                onClick={() => setPage(prev => prev + 1)}
              >
                Tiếp theo
              </Button>
            </div>
          </div>
        </div>
      )}

      {showForm ? (
        <ComplaintDrawer
          isTeacher={isTeacher}
          onClose={() => setShowForm(false)}
          onCreated={handleCreated}
        />
      ) : null}
    </div>
  )
}
