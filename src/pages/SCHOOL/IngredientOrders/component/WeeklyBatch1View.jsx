import React, { useCallback, useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material"
import { ArrowLeft, CalendarRange, ChevronLeft, ChevronRight, Save, Send } from "lucide-react"
import notice from "src/components/Notice"
import { PageTitleBar, Section, ToolbarRow, listToolbarStyles } from "src/components/ListToolbar"
import SupplyWeekService, {
  WEEK_STATUS_TONE,
  addDaysIso,
  dayLabel,
  errorMessage,
  formatDMY,
  formatQty,
  mondayOf,
} from "src/services/SupplyWeekService"

const headCellSx = { fontWeight: 600, color: "#64748b", bgcolor: "#f8fafc", whiteSpace: "nowrap" }
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

const PAST_REASON = "Đã qua hoặc là hôm nay"

/** Gom ngày bỏ qua theo lý do: "Đã qua: T2 30/11, T3 01/12 · Đã có đơn Đợt 1: T4 02/12". */
function skippedMessage(skipped = []) {
  const groups = new Map()
  for (const day of skipped) {
    const label = day.reason === PAST_REASON ? "Đã qua" : day.reason
    groups.set(label, [...(groups.get(label) || []), dayLabel(day.date)])
  }
  return [...groups].map(([label, days]) => `${label}: ${days.join(", ")}`).join(" · ")
}

/** Cả tuần không còn ngày cần tạo đơn: một câu ngắn theo lý do. */
function noDaysMessage(skipped = []) {
  if (skipped.length && skipped.every(day => day.reason === PAST_REASON))
    return "Tuần này đã qua, không tạo Đợt 1 được nữa."
  if (skipped.length && skipped.every(day => day.reason !== PAST_REASON))
    return "Tuần này đã có đơn Đợt 1 cho tất cả các ngày."
  return "Tuần này không còn ngày nào cần tạo đơn Đợt 1."
}

/** Bảng có viền mảnh, bo góc (dùng chung cho các bảng của màn). */
function TableBox({ children }) {
  return (
    <Box className={listToolbarStyles.tableWrap}>
      <Table size="small">{children}</Table>
    </Box>
  )
}

TableBox.propTypes = { children: PropTypes.node }

/** Bảng nguyên liệu × ngày của một NCC (lượng đặt Đợt 1, NCC không sửa được). */
function SupplierDemandTable({ supplier, dates }) {
  return (
    <TableBox>
      <TableHead>
        <TableRow>
          <TableCell sx={headCellSx}>Nguyên liệu</TableCell>
          <TableCell sx={headCellSx}>ĐVT</TableCell>
          {dates.map(date => (
            <TableCell key={date} sx={headCellSx} align="right">
              {dayLabel(date)}
            </TableCell>
          ))}
          <TableCell sx={headCellSx} align="right">
            Cả tuần
          </TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {supplier.items.map(item => (
          <TableRow key={item.ingredientEntryId}>
            <TableCell>{item.name}</TableCell>
            <TableCell sx={{ color: "#64748b" }}>{item.unit}</TableCell>
            {dates.map(date => (
              <TableCell key={date} align="right">
                {item.byDate[date] ? formatQty(item.byDate[date]) : "—"}
              </TableCell>
            ))}
            <TableCell align="right" sx={{ fontWeight: 700 }}>
              {formatQty(item.total)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </TableBox>
  )
}

SupplierDemandTable.propTypes = {
  supplier: PropTypes.object.isRequired,
  dates: PropTypes.arrayOf(PropTypes.string).isRequired,
}

/** Một yêu cầu tuần đã tạo: giờ giao từng ngày sửa được tới trước ngày giao. */
function CreatedWeek({ week, onUpdated }) {
  const [times, setTimes] = useState({})
  const [saving, setSaving] = useState("")

  useEffect(() => {
    setTimes(Object.fromEntries(week.days.map(day => [day.date, day.deliveryTime])))
  }, [week])

  const saveDay = async day => {
    const deliveryTime = times[day.date]
    if (!TIME_PATTERN.test(deliveryTime || "")) {
      notice({ msg: "Giờ giao không hợp lệ.", isSuccess: false })
      return
    }
    if (
      day.status !== "SENT" &&
      !window.confirm(
        "NCC đã tiếp nhận ngày này. Đổi giờ giao sẽ hủy phiếu giao đang chuẩn bị và NCC phải tiếp nhận lại. Tiếp tục?",
      )
    )
      return
    setSaving(day.date)
    try {
      const updated = await SupplyWeekService.updateDay(week.id, day.date, { deliveryTime })
      notice({ msg: `Đã đổi giờ giao ${dayLabel(day.date)}.`, isSuccess: true })
      onUpdated(updated)
    } catch (error) {
      notice({ msg: errorMessage(error, "Không đổi được giờ giao."), isSuccess: false })
    } finally {
      setSaving("")
    }
  }

  return (
    <Section
      title={`${week.supplier?.name} · ${week.code}`}
      extra={
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
          {week.vehiclePlate && (
            <Typography variant="body2" sx={{ color: "#64748b" }}>
              Xe <strong>{week.vehiclePlate}</strong>
            </Typography>
          )}
          <Chip size="small" color={WEEK_STATUS_TONE[week.status] || "default"} label={week.statusLabel} />
        </Box>
      }
    >
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 5fr) minmax(0, 4fr)" } }}>
        <TableBox>
          <TableHead>
            <TableRow>
              <TableCell sx={headCellSx}>Ngày giao</TableCell>
              <TableCell sx={headCellSx}>Giờ giao</TableCell>
              <TableCell sx={headCellSx}>Trạng thái</TableCell>
              <TableCell sx={headCellSx}>Phiếu giao</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {week.days.map(day => {
              const changed = times[day.date] && times[day.date] !== day.deliveryTime
              return (
                <TableRow key={day.date}>
                  <TableCell sx={{ whiteSpace: "nowrap", fontWeight: 600 }}>{dayLabel(day.date)}</TableCell>
                  <TableCell>
                    {day.editable ? (
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                        <TextField
                          type="time"
                          size="small"
                          value={times[day.date] || ""}
                          onChange={e => setTimes(prev => ({ ...prev, [day.date]: e.target.value }))}
                          sx={{ width: 116 }}
                        />
                        {changed && (
                          <Tooltip title="Lưu giờ giao">
                            <span>
                              <IconButton
                                size="small"
                                color="primary"
                                disabled={saving === day.date}
                                onClick={() => saveDay(day)}
                              >
                                {saving === day.date ? <CircularProgress size={16} /> : <Save size={16} />}
                              </IconButton>
                            </span>
                          </Tooltip>
                        )}
                      </Box>
                    ) : (
                      day.deliveryTime
                    )}
                  </TableCell>
                  <TableCell>{day.statusLabel}</TableCell>
                  <TableCell sx={{ color: day.delivery ? "inherit" : "#94a3b8" }}>
                    {day.delivery?.deliveryNo || "—"}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </TableBox>

        <TableBox>
          <TableHead>
            <TableRow>
              <TableCell sx={headCellSx}>Nguyên liệu cả tuần</TableCell>
              <TableCell sx={headCellSx} align="right">
                Tổng
              </TableCell>
              <TableCell sx={headCellSx}>Cơ sở cung ứng</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {week.items.map(item => (
              <TableRow key={item.ingredientEntryId}>
                <TableCell>{item.name}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                  {formatQty(item.total)} <span style={{ color: "#64748b" }}>{item.unit}</span>
                </TableCell>
                <TableCell sx={{ color: item.sourceFacilityName ? "inherit" : "#94a3b8" }}>
                  {item.sourceFacilityName || "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableBox>
      </Box>
    </Section>
  )
}

CreatedWeek.propTypes = {
  week: PropTypes.object.isRequired,
  onUpdated: PropTypes.func.isRequired,
}

export default function WeeklyBatch1View({ initialDate, todayStr, onBack, onCreated }) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(initialDate || addDaysIso(todayStr, 7)))
  const [weeks, setWeeks] = useState([])
  const [demand, setDemand] = useState(null)
  const [demandError, setDemandError] = useState("")
  const [loading, setLoading] = useState(false)
  const [times, setTimes] = useState({})
  const [note, setNote] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setDemandError("")
    setDemand(null)
    try {
      const list = await SupplyWeekService.list(weekStart)
      setWeeks(list)
      if (!list.length) {
        try {
          const result = await SupplyWeekService.demand(weekStart)
          setDemand(result)
          setTimes(
            Object.fromEntries((result?.days || []).map(day => [day.date, result.defaultDeliveryTime])),
          )
        } catch (error) {
          setDemandError(errorMessage(error, "Không tính được nhu cầu Đợt 1 của tuần."))
        }
      }
    } catch (error) {
      setWeeks([])
      setDemandError(errorMessage(error, "Không tải được yêu cầu nhập hàng tuần."))
    } finally {
      setLoading(false)
    }
  }, [weekStart])

  useEffect(() => {
    load()
  }, [load])

  const dates = useMemo(() => (demand?.days || []).map(day => day.date), [demand])
  const weekEnd = addDaysIso(weekStart, 4)

  const handleCreate = async () => {
    const days = dates.map(date => ({ date, deliveryTime: times[date] }))
    const invalid = days.find(day => !TIME_PATTERN.test(day.deliveryTime || ""))
    if (invalid) {
      notice({ msg: `Nhập giờ giao cho ${dayLabel(invalid.date)}.`, isSuccess: false })
      return
    }
    setSubmitting(true)
    try {
      await SupplyWeekService.create({ weekStart, days, note })
      notice({ msg: "Đã gửi yêu cầu nhập hàng Đợt 1 cả tuần cho NCC.", isSuccess: true })
      setNote("")
      onCreated?.()
      await load()
    } catch (error) {
      notice({ msg: errorMessage(error, "Không tạo được yêu cầu tuần."), isSuccess: false })
    } finally {
      setSubmitting(false)
    }
  }

  const replaceWeek = updated => {
    setWeeks(prev => prev.map(week => (week.id === updated.id ? updated : week)))
    onCreated?.()
  }

  const canCreate = !weeks.length && demand && dates.length > 0 && demand.suppliers.length > 0

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageTitleBar
        before={
          <Tooltip title="Quay lại danh sách">
            <IconButton onClick={onBack} aria-label="Quay lại danh sách">
              <ArrowLeft size={20} />
            </IconButton>
          </Tooltip>
        }
        icon={<CalendarRange size={20} />}
        title="Yêu cầu nhập hàng Đợt 1 theo tuần"
        actions={
          canCreate && (
            <Button
              variant="contained"
              disableElevation
              startIcon={<Send size={16} />}
              disabled={submitting}
              onClick={handleCreate}
            >
              {submitting ? "Đang gửi..." : "Tạo và gửi NCC cả tuần"}
            </Button>
          )
        }
      />

      <ToolbarRow
        divider
        left={
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <IconButton size="small" onClick={() => setWeekStart(addDaysIso(weekStart, -7))} aria-label="Tuần trước">
              <ChevronLeft size={18} />
            </IconButton>
            <Typography sx={{ fontWeight: 700, minWidth: 190, textAlign: "center" }}>
              Tuần {formatDMY(weekStart)} – {formatDMY(weekEnd)}
            </Typography>
            <IconButton size="small" onClick={() => setWeekStart(addDaysIso(weekStart, 7))} aria-label="Tuần sau">
              <ChevronRight size={18} />
            </IconButton>
          </Box>
        }
        right={
          <TextField
            type="date"
            size="small"
            value={weekStart}
            onChange={e => e.target.value && setWeekStart(mondayOf(e.target.value))}
            className={listToolbarStyles.search}
            sx={{ minWidth: 170 }}
            slotProps={{ htmlInput: { "aria-label": "Chọn tuần" } }}
          />
        }
      />

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : weeks.length ? (
        <>
          <Typography variant="body2" sx={{ color: "#64748b", mt: -1 }}>
            Đã gửi NCC. Đổi được giờ giao các ngày từ mai trở đi; ngày NCC đã tiếp nhận sẽ chờ NCC tiếp nhận lại.
          </Typography>
          {weeks.map(week => (
            <CreatedWeek key={week.id} week={week} onUpdated={replaceWeek} />
          ))}
        </>
      ) : demandError ? (
        <Alert severity="warning">{demandError}</Alert>
      ) : demand ? (
        !dates.length ? (
          <Alert severity="info">{noDaysMessage(demand.skippedDates)}</Alert>
        ) : (
          <>
            {demand.skippedDates?.length > 0 && (
              <Typography variant="body2" sx={{ color: "#64748b", mt: -1 }}>
                Không tạo Đợt 1 — {skippedMessage(demand.skippedDates)}
              </Typography>
            )}

            <Section title="Giờ giao và suất Đợt 1">
              <TableBox>
                <TableHead>
                  <TableRow>
                    <TableCell sx={headCellSx}>Ngày giao</TableCell>
                    <TableCell sx={headCellSx}>Giờ giao</TableCell>
                    <TableCell sx={headCellSx} align="right">
                      Suất Đợt 1
                    </TableCell>
                    <TableCell sx={headCellSx}>Theo khối (≈50% sĩ số đăng ký; bữa giữa 2 đợt đặt đủ)</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {demand.days.map(day => (
                    <TableRow key={day.date}>
                      <TableCell sx={{ whiteSpace: "nowrap", fontWeight: 600 }}>{dayLabel(day.date)}</TableCell>
                      <TableCell>
                        <TextField
                          type="time"
                          size="small"
                          value={times[day.date] || ""}
                          onChange={e => setTimes(prev => ({ ...prev, [day.date]: e.target.value }))}
                          sx={{ width: 116 }}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        {day.grades.reduce((sum, grade) => sum + grade.batch1Portions, 0)}
                      </TableCell>
                      <TableCell sx={{ color: "#64748b" }}>
                        {day.grades
                          .map(grade => `${grade.gradeName}: ⌊${grade.plannedPortions}/2⌋ = ${grade.batch1Portions}`)
                          .join(" · ")}
                        {(day.midMeals || []).map(meal => (
                          <Box key={meal.mealType} sx={{ display: "flex", alignItems: "center", gap: 1, mt: 0.5 }}>
                            <Tooltip title="Bữa phát trước khi Đợt 2 về: đặt đủ suất ở Đợt 1, nấu ngay khi nhận Đợt 1, không có ở Đợt 2.">
                              <Chip size="small" color="info" variant="outlined" label={`${meal.mealName}: đủ suất`} />
                            </Tooltip>
                            <span>
                              {meal.grades.map(grade => `${grade.gradeName}: ${grade.portions}`).join(" · ")}
                            </span>
                          </Box>
                        ))}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </TableBox>
            </Section>

            {demand.suppliers.length ? (
              demand.suppliers.map(supplier => (
                <Section key={supplier.supplierId} title={supplier.supplierName}>
                  <SupplierDemandTable supplier={supplier} dates={dates} />
                </Section>
              ))
            ) : (
              <Alert severity="info">Không có nguyên liệu tươi nào cần đặt ở Đợt 1 của tuần này.</Alert>
            )}

            {demand.suppliers.length > 0 && (
              <Section title="Ghi chú cho NCC">
                <TextField
                  placeholder="Không bắt buộc"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  fullWidth
                  multiline
                  minRows={2}
                  slotProps={{ htmlInput: { maxLength: 2000 } }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 3, bgcolor: "#fff" } }}
                />
              </Section>
            )}
          </>
        )
      ) : null}
    </Box>
  )
}

WeeklyBatch1View.propTypes = {
  initialDate: PropTypes.string,
  todayStr: PropTypes.string.isRequired,
  onBack: PropTypes.func.isRequired,
  onCreated: PropTypes.func,
}
