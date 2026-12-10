import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Skeleton,
  Tab,
  Tabs,
  TextField,
} from "@mui/material"
import WasteRateRequestCard from "src/components/WasteRateRequest/WasteRateRequestCard"
import WasteRateRequestHistory from "src/components/WasteRateRequest/WasteRateRequestHistory"
import { normalizeRequestSearch } from "src/lib/registration"
import notice from "src/components/Notice"
import IngredientWasteRateService from "src/services/IngredientWasteRateService"
import WasteRateFilters, { EMPTY_FILTERS } from "./component/WasteRateFilters"
import WasteRateTable from "./component/WasteRateTable"
import { isDirty, parsePercent } from "./component/wasteRate"
import styles from "./component/KitchenWasteRates.module.scss"

const errorMessage = (failure, fallback) =>
  failure?.response?.data?.message || fallback

function KitchenWasteRates() {
  const [rows, setRows] = useState([])
  const [drafts, setDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [retry, setRetry] = useState(0)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const savingRef = useRef(false)
  const [tab, setTab] = useState("rates")
  const [pendingRequest, setPendingRequest] = useState(null)
  const [reasonOpen, setReasonOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [reasonError, setReasonError] = useState("")
  const [historyKey, setHistoryKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
    Promise.all([
      IngredientWasteRateService.getWasteRates(),
      IngredientWasteRateService.listRequests({ status: "PENDING", limit: 1 }),
    ])
      .then(([response, pending]) => {
        if (!active) return
        setRows(response)
        setPendingRequest(pending.items[0] || null)
        setDrafts({})
      })
      .catch(failure => {
        if (active)
          setError(errorMessage(failure, "Không tải được tỷ lệ hao hụt."))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [retry])

  // Lọc theo tỷ lệ đã lưu để dòng không biến mất khi đang nhập.
  const filteredRows = useMemo(() => {
    const keyword = normalizeRequestSearch(filters.search)
    return rows.filter(row => {
      if (keyword && !normalizeRequestSearch(row.ingredientName).includes(keyword))
        return false
      if (filters.handlingType && row.handlingType !== filters.handlingType)
        return false
      if (filters.rate === "WITH") return Number(row.wasteRate) > 0
      if (filters.rate === "ZERO") return Number(row.wasteRate) === 0
      if (filters.rate === "UNSAVED") return row.id in drafts
      return true
    })
  }, [rows, filters, drafts])

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pageRows = filteredRows.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  )

  // Tính trên mọi trang, không chỉ các dòng đang hiện.
  const changes = useMemo(
    () =>
      rows
        .filter(row => isDirty(row, drafts))
        .map(row => ({ row, ...parsePercent(drafts[row.id]) })),
    [rows, drafts],
  )
  const invalidCount = changes.filter(change => change.error).length
  const pending = changes.filter(change => !change.error)

  const changeFilters = next => {
    setFilters(next)
    setPage(1)
  }

  const reload = () => {
    setRetry(value => value + 1)
    setHistoryKey(value => value + 1)
  }

  // Bếp không sửa trực tiếp: gửi một đề xuất gồm mọi dòng đã đổi để BGH duyệt (TASK-30).
  const submit = async () => {
    if (savingRef.current || invalidCount || !pending.length) return
    const value = reason.trim()
    if (!value) return setReasonError("Nhập lý do để BGH xem xét.")
    if (value.length > 500) return setReasonError("Tối đa 500 ký tự.")
    savingRef.current = true
    setSaving(true)
    try {
      await IngredientWasteRateService.createRequest(
        value,
        pending.map(change => ({
          ingredientEntryId: change.row.id,
          wasteRate: change.rate,
        })),
      )
      notice({
        msg: `Đã gửi đề xuất cho ${pending.length} nguyên liệu`,
        desc: "Tỷ lệ chỉ đổi sau khi BGH duyệt.",
      })
      setReasonOpen(false)
      setReason("")
      if (filters.rate === "UNSAVED") changeFilters(EMPTY_FILTERS)
      reload()
    } catch (failure) {
      setReasonError(errorMessage(failure, "Không gửi được đề xuất."))
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const cancelPending = async () => {
    if (!pendingRequest || savingRef.current) return
    savingRef.current = true
    setSaving(true)
    try {
      await IngredientWasteRateService.cancelRequest(pendingRequest.id)
      notice({ msg: "Đã huỷ đề xuất" })
      reload()
    } catch (failure) {
      notice({
        msg: "Không huỷ được đề xuất",
        desc: errorMessage(failure, "Vui lòng thử lại."),
        isSuccess: false,
      })
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <div className={styles["waste-rates-page"]}>
      <header>
        <h1 className={styles["waste-rates-page__title"]}>
          Tỷ lệ hao hụt nguyên liệu
        </h1>
        <p className={styles["waste-rates-page__intro"]}>
          Dùng để tính lượng nguyên liệu sống cần đặt và lấy từ kho. Không áp
          dụng cho gia vị dùng chung của bữa. Mọi thay đổi cần Ban Giám hiệu
          duyệt; nguyên liệu đang dùng trong quy trình suất ăn sẽ áp dụng khi
          ngày đó phân bổ xong.
        </p>
      </header>

      <Tabs value={tab} onChange={(_, next) => setTab(next)}>
        <Tab value="rates" label="Tỷ lệ hao hụt" />
        <Tab value="history" label="Lịch sử đề xuất" />
      </Tabs>

      {tab === "history" && (
        <WasteRateRequestHistory
          reloadKey={historyKey}
          emptyText="Bếp chưa gửi đề xuất nào."
        />
      )}

      {tab === "rates" && loading && <Skeleton variant="rounded" height={360} />}
      {tab === "rates" && !loading && error && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              onClick={() => setRetry(value => value + 1)}
            >
              Thử lại
            </Button>
          }
        >
          {error}
        </Alert>
      )}
      {tab === "rates" && !loading && !error && rows.length === 0 && (
        <Alert severity="info">
          Trường chưa có nguyên liệu nào trong danh mục.
        </Alert>
      )}
      {tab === "rates" && !loading && !error && rows.length > 0 && (
        <>
          {pendingRequest && (
            <>
              <Alert severity="warning">
                Đang có một đề xuất chờ BGH duyệt. Huỷ đề xuất này nếu muốn gửi
                đề xuất khác.
              </Alert>
              <WasteRateRequestCard
                request={pendingRequest}
                actions={
                  <Button color="error" disabled={saving} onClick={cancelPending}>
                    Huỷ đề xuất
                  </Button>
                }
              />
            </>
          )}
          <section className={styles["waste-rates-page__card"]}>
            <WasteRateFilters
              filters={filters}
              onChange={changeFilters}
              unsavedCount={changes.length}
            />
            <WasteRateTable
              rows={pageRows}
              drafts={drafts}
              saving={saving}
              readOnly={Boolean(pendingRequest)}
              onDraft={(id, value) =>
                setDrafts(current => ({ ...current, [id]: value }))
              }
              page={currentPage}
              pageSize={pageSize}
              totalItems={filteredRows.length}
              onPageChange={setPage}
              onPageSizeChange={size => {
                setPageSize(size)
                setPage(1)
              }}
            />
          </section>

          {changes.length > 0 && (
            <div className={styles["waste-rates-page__footer"]}>
              <span
                className={`${styles["waste-rates-page__hint"]} ${
                  invalidCount ? styles["waste-rates-page__hint--error"] : ""
                }`}
                aria-live="polite"
              >
                {invalidCount
                  ? `${invalidCount} dòng nhập chưa đúng.`
                  : `${pending.length} nguyên liệu chưa gửi duyệt.`}
              </span>
              <div className={styles["waste-rates-page__actions"]}>
                {filters.rate !== "UNSAVED" && (
                  <Button
                    disabled={saving}
                    onClick={() =>
                      changeFilters({ ...EMPTY_FILTERS, rate: "UNSAVED" })
                    }
                  >
                    Xem lại
                  </Button>
                )}
                <Button
                  disabled={saving}
                  onClick={() => {
                    setDrafts({})
                    if (filters.rate === "UNSAVED") changeFilters(EMPTY_FILTERS)
                  }}
                >
                  Hủy
                </Button>
                <Button
                  variant="contained"
                  disabled={saving || invalidCount > 0}
                  onClick={() => {
                    setReasonError("")
                    setReasonOpen(true)
                  }}
                >
                  Gửi BGH duyệt
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <Dialog
        open={reasonOpen}
        onClose={saving ? undefined : () => setReasonOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Gửi đề xuất tỷ lệ hao hụt</DialogTitle>
        <DialogContent>
          <p>
            {pending.length} nguyên liệu sẽ được gửi để Ban Giám hiệu duyệt.
          </p>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label="Lý do đề xuất"
            value={reason}
            error={Boolean(reasonError)}
            helperText={reasonError || `${reason.trim().length}/500`}
            onChange={event => {
              setReason(event.target.value)
              if (reasonError) setReasonError("")
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button disabled={saving} onClick={() => setReasonOpen(false)}>
            Huỷ
          </Button>
          <Button variant="contained" disabled={saving} onClick={submit}>
            {saving ? "Đang gửi..." : "Gửi"}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default KitchenWasteRates
