import React, { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Alert, Button, Skeleton, TextField } from "@mui/material"
import { PackagePlus } from "lucide-react"
import { FilterPills, PageTitleBar, ToolbarRow, listToolbarStyles } from "src/components/ListToolbar"
import SupplyRoundService from "src/services/SupplyRoundService"
import notice from "src/components/Notice"
import RoundPlanDetails from "./component/RoundPlanDetails"
import "./style.scss"

function todayInVietnam() {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

export default function SupplyRoundPlan() {
  // Mở đúng ngày/đợt từ danh sách phiếu nhập (?date=YYYY-MM-DD&batchNo=1|2).
  const [searchParams, setSearchParams] = useSearchParams()
  const today = todayInVietnam()
  const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.get("date") || "")
    ? searchParams.get("date")
    : today
  const batchParam = searchParams.get("batchNo")
  const initialBatch = batchParam === "2" ? "2" : "1"
  const [date, setDate] = useState(initialDate)
  const [batchNo, setBatchNo] = useState(initialBatch)
  // Mở từ sidebar (không có đợt trên URL): hôm nay, ưu tiên Đợt 2 nếu còn món kho phải xử lý.
  const [ready, setReady] = useState(batchParam === "1" || batchParam === "2")

  useEffect(() => {
    if (ready) return undefined
    let active = true
    SupplyRoundService.get({ date: initialDate, batchNo: "2" })
      .then(result => {
        const pending = (result?.data?.dishes || []).some(dish =>
          ["PENDING_WAREHOUSE", "PLAN_FAILED", "REPLAN_REQUIRED"].includes(dish.status),
        )
        if (active && pending) setBatchNo("2")
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true)
      })
    return () => {
      active = false
    }
  }, [ready, initialDate])

  useEffect(() => {
    if (!ready) return
    const next = new URLSearchParams(searchParams)
    next.set("date", date)
    next.set("batchNo", batchNo)
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true })
  }, [ready, date, batchNo, searchParams, setSearchParams])
  const [round, setRound] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reload, setReload] = useState(0)
  const [working, setWorking] = useState(null)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError("")
      setRound(null)
      try {
        // Đợt hôm nay: kho đồng bộ lại các bước tự động trước khi xem; tài khoản chỉ có quyền xem dùng GET.
        const result =
          date === todayInVietnam()
            ? await SupplyRoundService.sync({ date, batchNo }).catch(failure =>
                failure.response?.status === 403
                  ? SupplyRoundService.get({ date, batchNo })
                  : Promise.reject(failure),
              )
            : await SupplyRoundService.get({ date, batchNo })
        if (active) setRound(result.data)
      } catch (failure) {
        if (active) setError(failure.response?.data?.message || "Không thể tải kế hoạch đợt giao.")
      } finally {
        if (active) setLoading(false)
      }
    }
    if (date && ready) void load()
    return () => { active = false }
  }, [ready, date, batchNo, reload])

  async function changeDish(dish, action) {
    setWorking(dish.id)
    try {
      const result = action === "approve"
        ? await SupplyRoundService.approve(round.id, dish.id, dish.planVersion)
        : await SupplyRoundService.retry(round.id, dish.id)
      setRound(result.data)
      if (action === "approve") notice({ msg: "Đã duyệt kế hoạch của món" })
    } catch (failure) {
      notice({ msg: failure.response?.data?.message || "Không thể cập nhật kế hoạch của món.", isSuccess: false })
      if (failure.response?.status === 409) setReload(value => value + 1)
    } finally {
      setWorking(null)
    }
  }

  const current = round?.date === date && String(round.batchNo) === batchNo ? round : null
  return (
    <section className="supply-round-plan">
      <PageTitleBar icon={<PackagePlus size={20} />} title="Bổ sung nguyên liệu lưu mẫu" />
      <ToolbarRow
        divider
        left={
          <FilterPills
            ariaLabel="Đợt giao"
            value={batchNo}
            onChange={value => !working && setBatchNo(value)}
            items={[
              { id: "1", label: "Đợt 1" },
              { id: "2", label: "Đợt 2" },
            ]}
          />
        }
        right={
          <TextField
            type="date"
            size="small"
            value={date}
            disabled={Boolean(working)}
            onChange={event => event.target.value && setDate(event.target.value)}
            className={listToolbarStyles.search}
            sx={{ minWidth: 170 }}
            slotProps={{ htmlInput: { "aria-label": "Ngày giao" } }}
          />
        }
      />
      {!date && <Alert severity="info">Chọn ngày giao để xem kế hoạch.</Alert>}
      {date && loading && <Skeleton variant="rounded" height={160} />}
      {date && !loading && error && <Alert severity="error" action={<Button onClick={() => setReload(value => value + 1)}>Tải lại</Button>}>{error}</Alert>}
      {date && !loading && current && !current.actionable && (
        <Alert severity="info">
          {date < today ? "Đợt giao đã qua, chỉ xem." : "Chưa đến ngày giao, chỉ xem."}
        </Alert>
      )}
      {date && !loading && current && (
        <RoundPlanDetails round={current} working={working} actionable={Boolean(current.actionable)} onAction={changeDish} />
      )}
    </section>
  )
}
