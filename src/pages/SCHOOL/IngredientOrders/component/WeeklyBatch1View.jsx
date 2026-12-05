import React, { useCallback, useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
} from "@mui/material"
import {
  ArrowLeft,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  CopyCheck,
  Save,
  Send,
  Store,
  Truck,
  Users,
} from "lucide-react"
import notice from "src/components/Notice"
import { PageTitleBar, Section, ToolbarRow, listToolbarStyles as lt } from "src/components/ListToolbar"
import SupplyWeekService, {
  addDaysIso,
  errorMessage,
  formatDMY,
  formatPhone,
  formatQty,
  mondayOf,
} from "src/services/SupplyWeekService"
import styles from "./WeeklyBatch1View.module.scss"

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const PAST_REASON = "Đã qua hoặc là hôm nay"

const WEEKDAYS = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"]

/** "2026-11-30" → { weekday: "Thứ Hai", date: "30/11" } */
function dayParts(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number)
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return { weekday, date: `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}` }
}

/** "Thứ Hai, 30/11" */
const fullDay = iso => {
  const { weekday, date } = dayParts(iso)
  return `${weekday}, ${date}`
}

// Đơn vị tính viết đầy đủ, không viết tắt.
const UNIT_NAMES = {
  kg: "ki-lô-gam",
  g: "gam",
  gr: "gam",
  mg: "mi-li-gam",
  l: "lít",
  lit: "lít",
  ml: "mi-li-lít",
}
const unitName = unit => {
  const key = String(unit || "").trim().toLowerCase()
  return UNIT_NAMES[key] || unit || "—"
}

// Nhãn trạng thái từ máy chủ viết tắt "NCC": hiển thị đầy đủ.
const fullLabel = label =>
  String(label || "")
    .replace(/^NCC/, "Nhà cung cấp")
    .replace(/NCC/g, "nhà cung cấp")

const STATUS_CLASS = {
  WAITING_SUPPLIER: lt.statusWarn,
  ACCEPTED: lt.statusOk,
  COMPLETED: lt.statusInfo,
}

/** Gom ngày bỏ qua theo lý do: "Đã qua: Thứ Hai, 30/11 · Đã có đơn Đợt 1: Thứ Tư, 02/12". */
function skippedMessage(skipped = []) {
  const groups = new Map()
  for (const day of skipped) {
    const label = day.reason === PAST_REASON ? "Đã qua" : day.reason
    groups.set(label, [...(groups.get(label) || []), fullDay(day.date)])
  }
  return [...groups].map(([label, days]) => `${label}: ${days.join("; ")}`).join(" · ")
}

/** Cả tuần không còn ngày cần tạo đơn: một câu ngắn theo lý do. */
function noDaysMessage(skipped = []) {
  if (skipped.length && skipped.every(day => day.reason === PAST_REASON))
    return "Tuần này đã qua, không tạo yêu cầu Đợt 1 được nữa."
  if (skipped.length && skipped.every(day => day.reason !== PAST_REASON))
    return "Tuần này đã có đơn Đợt 1 cho tất cả các ngày."
  return "Tuần này không còn ngày nào cần tạo đơn Đợt 1."
}

/** Tiêu đề cột ngày hai dòng: thứ ở trên, ngày ở dưới. */
function DayHead({ iso }) {
  const { weekday, date } = dayParts(iso)
  return (
    <span className={styles.dayHead}>
      <span>{weekday}</span>
      <span className={styles.dayHeadDate}>{date}</span>
    </span>
  )
}

DayHead.propTypes = { iso: PropTypes.string.isRequired }

/** Ô ngày giao trong bảng: "Thứ Hai" đậm, ngày nhạt bên dưới. */
function DayCell({ iso }) {
  const { weekday, date } = dayParts(iso)
  return (
    <span className={styles.dayCell}>
      <strong>{weekday}</strong>
      <span className={lt.muted}>{date}</span>
    </span>
  )
}

DayCell.propTypes = { iso: PropTypes.string.isRequired }

/** Bảng nguyên liệu × ngày của một nhà cung cấp (lượng đặt Đợt 1, nhà cung cấp không sửa được). */
function SupplierDemandTable({ supplier, dates }) {
  return (
    <div className={lt.tableWrap}>
      <Table size="small" className={lt.dataTable}>
        <TableHead>
          <TableRow>
            <TableCell>Nguyên liệu</TableCell>
            <TableCell>Đơn vị tính</TableCell>
            {dates.map(date => (
              <TableCell key={date} align="right">
                <DayHead iso={date} />
              </TableCell>
            ))}
            <TableCell align="right" className={styles.totalHead}>
              Tổng cả tuần
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {supplier.items.map(item => (
            <TableRow key={item.ingredientEntryId} hover>
              <TableCell className={lt.strong}>{item.name}</TableCell>
              <TableCell className={lt.muted}>{unitName(item.unit)}</TableCell>
              {dates.map(date => (
                <TableCell key={date} align="right" className={item.byDate[date] ? lt.num : lt.muted}>
                  {item.byDate[date] ? formatQty(item.byDate[date]) : "—"}
                </TableCell>
              ))}
              <TableCell align="right" className={`${lt.num} ${styles.totalCell}`}>
                {formatQty(item.total)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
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
        "Nhà cung cấp đã tiếp nhận ngày này. Đổi giờ giao sẽ hủy phiếu giao đang chuẩn bị và nhà cung cấp phải tiếp nhận lại. Tiếp tục?",
      )
    )
      return
    setSaving(day.date)
    try {
      const updated = await SupplyWeekService.updateDay(week.id, day.date, { deliveryTime })
      notice({ msg: `Đã đổi giờ giao ${fullDay(day.date)}.`, isSuccess: true })
      onUpdated(updated)
    } catch (error) {
      notice({ msg: errorMessage(error, "Không đổi được giờ giao."), isSuccess: false })
    } finally {
      setSaving("")
    }
  }

  return (
    <section className={styles.weekCard}>
      <header className={styles.weekCardHead}>
        <div className={styles.weekCardTitle}>
          <Store size={18} aria-hidden="true" />
          <h3>{week.supplier?.name}</h3>
          <span className={`${lt.status} ${STATUS_CLASS[week.status] || ""}`}>{fullLabel(week.statusLabel)}</span>
        </div>
        <dl className={styles.weekMeta}>
          <div>
            <dt>Mã yêu cầu</dt>
            <dd>{week.code}</dd>
          </div>
          <div>
            <dt>Biển số xe</dt>
            <dd>{week.vehiclePlate || "Chưa nhập"}</dd>
          </div>
          <div>
            <dt>Tài xế</dt>
            <dd>{week.driverName || "Chưa nhập"}</dd>
          </div>
          <div>
            <dt>Số điện thoại tài xế</dt>
            <dd>
              {week.driverPhone ? <a href={`tel:${week.driverPhone}`}>{formatPhone(week.driverPhone)}</a> : "Chưa nhập"}
            </dd>
          </div>
        </dl>
      </header>

      <div className={styles.weekCardBody}>
        <div>
          <h4 className={styles.blockTitle}>Lịch giao trong tuần</h4>
          <div className={lt.tableWrap}>
            <Table size="small" className={lt.dataTable}>
              <TableHead>
                <TableRow>
                  <TableCell>Ngày giao</TableCell>
                  <TableCell>Giờ giao</TableCell>
                  <TableCell>Trạng thái</TableCell>
                  <TableCell>Phiếu giao</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {week.days.map(day => {
                  const changed = times[day.date] && times[day.date] !== day.deliveryTime
                  return (
                    <TableRow key={day.date} hover>
                      <TableCell>
                        <DayCell iso={day.date} />
                      </TableCell>
                      <TableCell>
                        {day.editable ? (
                          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                            <TextField
                              type="time"
                              size="small"
                              value={times[day.date] || ""}
                              onChange={e => setTimes(prev => ({ ...prev, [day.date]: e.target.value }))}
                              sx={{ width: 120 }}
                              slotProps={{ htmlInput: { "aria-label": `Giờ giao ${fullDay(day.date)}` } }}
                            />
                            {changed && (
                              <Tooltip title="Lưu giờ giao">
                                <span>
                                  <IconButton
                                    size="small"
                                    color="primary"
                                    disabled={saving === day.date}
                                    onClick={() => saveDay(day)}
                                    aria-label="Lưu giờ giao"
                                  >
                                    {saving === day.date ? <CircularProgress size={16} /> : <Save size={16} />}
                                  </IconButton>
                                </span>
                              </Tooltip>
                            )}
                          </Box>
                        ) : (
                          <span className={lt.num}>{day.deliveryTime}</span>
                        )}
                      </TableCell>
                      <TableCell>{fullLabel(day.statusLabel)}</TableCell>
                      <TableCell className={day.delivery ? "" : lt.muted}>
                        {day.delivery?.deliveryNo || "Chưa có"}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </div>

        <div>
          <h4 className={styles.blockTitle}>Nguyên liệu cả tuần</h4>
          <div className={lt.tableWrap}>
            <Table size="small" className={lt.dataTable}>
              <TableHead>
                <TableRow>
                  <TableCell>Nguyên liệu</TableCell>
                  <TableCell align="right">Tổng cả tuần</TableCell>
                  <TableCell>Đơn vị tính</TableCell>
                  <TableCell>Cơ sở cung ứng</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {week.items.map(item => (
                  <TableRow key={item.ingredientEntryId} hover>
                    <TableCell className={lt.strong}>{item.name}</TableCell>
                    <TableCell align="right" className={`${lt.num} ${styles.totalCell}`}>
                      {formatQty(item.total)}
                    </TableCell>
                    <TableCell className={lt.muted}>{unitName(item.unit)}</TableCell>
                    <TableCell className={item.sourceFacilityName ? "" : lt.muted}>
                      {item.sourceFacilityName || "Nhà cung cấp chưa chọn"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </section>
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
          setTimes(Object.fromEntries((result?.days || []).map(day => [day.date, result.defaultDeliveryTime])))
        } catch (error) {
          setDemandError(errorMessage(error, "Không tính được nhu cầu Đợt 1 của tuần."))
        }
      }
    } catch (error) {
      setWeeks([])
      setDemandError(errorMessage(error, "Không tải được yêu cầu nhập hàng của tuần."))
    } finally {
      setLoading(false)
    }
  }, [weekStart])

  useEffect(() => {
    load()
  }, [load])

  const dates = useMemo(() => (demand?.days || []).map(day => day.date), [demand])
  const weekEnd = addDaysIso(weekStart, 4)

  const totals = useMemo(() => {
    if (!demand) return null
    const portions = (demand.days || []).reduce(
      (sum, day) => sum + day.grades.reduce((acc, grade) => acc + grade.batch1Portions, 0),
      0,
    )
    const ingredients = (demand.suppliers || []).reduce((sum, supplier) => sum + supplier.items.length, 0)
    return { days: dates.length, suppliers: demand.suppliers?.length || 0, ingredients, portions }
  }, [demand, dates])

  const applyFirstTimeToAll = () => {
    const first = times[dates[0]]
    if (!TIME_PATTERN.test(first || "")) return
    setTimes(Object.fromEntries(dates.map(date => [date, first])))
  }

  const handleCreate = async () => {
    const days = dates.map(date => ({ date, deliveryTime: times[date] }))
    const invalid = days.find(day => !TIME_PATTERN.test(day.deliveryTime || ""))
    if (invalid) {
      notice({ msg: `Nhập giờ giao cho ${fullDay(invalid.date)}.`, isSuccess: false })
      return
    }
    setSubmitting(true)
    try {
      await SupplyWeekService.create({ weekStart, days, note })
      notice({ msg: "Đã gửi yêu cầu nhập hàng Đợt 1 cả tuần cho nhà cung cấp.", isSuccess: true })
      setNote("")
      onCreated?.()
      await load()
    } catch (error) {
      notice({ msg: errorMessage(error, "Không tạo được yêu cầu của tuần."), isSuccess: false })
    } finally {
      setSubmitting(false)
    }
  }

  const replaceWeek = updated => {
    setWeeks(prev => prev.map(week => (week.id === updated.id ? updated : week)))
    onCreated?.()
  }

  const canCreate = !weeks.length && demand && dates.length > 0 && demand.suppliers.length > 0
  const sameTimeForAll = dates.length > 1 && dates.every(date => times[date] === times[dates[0]])

  const submitButton = (
    <Button
      variant="contained"
      disableElevation
      startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <Send size={16} />}
      disabled={submitting}
      onClick={handleCreate}
    >
      {submitting ? "Đang gửi..." : "Tạo và gửi cho nhà cung cấp"}
    </Button>
  )

  return (
    <Box className={styles.page}>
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
        actions={canCreate && submitButton}
      />

      <p className={lt.intro}>
        Tạo một lần cho cả tuần và đặt giờ giao từng ngày. Đến ngày, nhà cung cấp giao theo giờ đã đặt, không cần xác
        nhận lại mỗi ngày.
      </p>

      <ToolbarRow
        divider
        left={
          <div className={styles.weekNav}>
            <IconButton size="small" onClick={() => setWeekStart(addDaysIso(weekStart, -7))} aria-label="Tuần trước">
              <ChevronLeft size={18} />
            </IconButton>
            <span className={styles.weekLabel}>
              Tuần {formatDMY(weekStart)} – {formatDMY(weekEnd)}
            </span>
            <IconButton size="small" onClick={() => setWeekStart(addDaysIso(weekStart, 7))} aria-label="Tuần sau">
              <ChevronRight size={18} />
            </IconButton>
          </div>
        }
        right={
          <TextField
            type="date"
            size="small"
            value={weekStart}
            onChange={e => e.target.value && setWeekStart(mondayOf(e.target.value))}
            sx={{ minWidth: 170 }}
            slotProps={{ htmlInput: { "aria-label": "Chọn ngày bất kỳ trong tuần" } }}
          />
        }
      />

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : weeks.length ? (
        <>
          <Alert severity="success" variant="outlined" className={styles.notice}>
            Đã gửi yêu cầu cho nhà cung cấp. Có thể đổi giờ giao của các ngày từ ngày mai trở đi; ngày nhà cung cấp đã
            tiếp nhận sẽ chờ nhà cung cấp tiếp nhận lại.
          </Alert>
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
            {totals && (
              <div className={styles.stats}>
                <div className={styles.stat}>
                  <CalendarRange size={18} aria-hidden="true" />
                  <span className={styles.statValue}>{totals.days}</span>
                  <span className={styles.statLabel}>ngày giao</span>
                </div>
                <div className={styles.stat}>
                  <Users size={18} aria-hidden="true" />
                  <span className={styles.statValue}>{totals.portions.toLocaleString("vi-VN")}</span>
                  <span className={styles.statLabel}>suất Đợt 1 cả tuần</span>
                </div>
                <div className={styles.stat}>
                  <Store size={18} aria-hidden="true" />
                  <span className={styles.statValue}>{totals.suppliers}</span>
                  <span className={styles.statLabel}>nhà cung cấp</span>
                </div>
                <div className={styles.stat}>
                  <Truck size={18} aria-hidden="true" />
                  <span className={styles.statValue}>{totals.ingredients}</span>
                  <span className={styles.statLabel}>nguyên liệu tươi</span>
                </div>
              </div>
            )}

            {demand.skippedDates?.length > 0 && (
              <Alert severity="info" variant="outlined" className={styles.notice}>
                Không tạo Đợt 1 cho các ngày sau — {skippedMessage(demand.skippedDates)}
              </Alert>
            )}

            <Section
              title="1. Giờ giao và số suất từng ngày"
              extra={
                dates.length > 1 && (
                  <Button
                    size="small"
                    startIcon={<CopyCheck size={16} />}
                    onClick={applyFirstTimeToAll}
                    disabled={sameTimeForAll}
                  >
                    Dùng giờ của {dayParts(dates[0]).weekday} cho cả tuần
                  </Button>
                )
              }
            >
              <div className={lt.tableWrap}>
                <Table size="small" className={lt.dataTable}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Ngày giao</TableCell>
                      <TableCell>Giờ giao</TableCell>
                      <TableCell align="right">Số suất Đợt 1</TableCell>
                      <TableCell>Chia theo khối (một nửa số suất đăng ký, làm tròn xuống)</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {demand.days.map(day => (
                      <TableRow key={day.date} hover>
                        <TableCell>
                          <DayCell iso={day.date} />
                        </TableCell>
                        <TableCell>
                          <TextField
                            type="time"
                            size="small"
                            value={times[day.date] || ""}
                            onChange={e => setTimes(prev => ({ ...prev, [day.date]: e.target.value }))}
                            sx={{ width: 130 }}
                            slotProps={{
                              input: { startAdornment: <Clock size={15} className={styles.timeIcon} /> },
                              htmlInput: { "aria-label": `Giờ giao ${fullDay(day.date)}` },
                            }}
                          />
                        </TableCell>
                        <TableCell align="right" className={`${lt.num} ${styles.totalCell}`}>
                          {day.grades.reduce((sum, grade) => sum + grade.batch1Portions, 0).toLocaleString("vi-VN")}
                        </TableCell>
                        <TableCell>
                          <div className={styles.gradeList}>
                            {day.grades.map(grade => (
                              <span key={grade.gradeName} className={styles.gradeItem}>
                                <strong>{grade.gradeName}</strong>: {grade.batch1Portions} suất
                                <span className={lt.muted}> / {grade.plannedPortions} đăng ký</span>
                              </span>
                            ))}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Section>

            {demand.suppliers.length ? (
              <Section title="2. Nguyên liệu đặt theo từng nhà cung cấp">
                <div className={styles.supplierList}>
                  {demand.suppliers.map(supplier => (
                    <div key={supplier.supplierId} className={styles.supplierBlock}>
                      <div className={styles.supplierHead}>
                        <Store size={16} aria-hidden="true" />
                        <span className={styles.supplierName}>{supplier.supplierName}</span>
                        <span className={lt.muted}>· {supplier.items.length} nguyên liệu</span>
                      </div>
                      <SupplierDemandTable supplier={supplier} dates={dates} />
                    </div>
                  ))}
                </div>
              </Section>
            ) : (
              <Alert severity="info">Không có nguyên liệu tươi nào cần đặt ở Đợt 1 của tuần này.</Alert>
            )}

            {demand.suppliers.length > 0 && (
              <Section title="3. Ghi chú gửi nhà cung cấp">
                <TextField
                  placeholder="Không bắt buộc. Ví dụ: giao ở cổng sau, xe lạnh có niêm phong..."
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  fullWidth
                  multiline
                  minRows={2}
                  slotProps={{ htmlInput: { maxLength: 2000 } }}
                />
              </Section>
            )}

            {canCreate && (
              <div className={styles.footer}>
                <span className={lt.muted}>
                  Gửi {totals?.suppliers} yêu cầu (mỗi nhà cung cấp một yêu cầu) cho {totals?.days} ngày giao.
                </span>
                <div className={styles.footerActions}>
                  <Button variant="outlined" color="inherit" onClick={onBack}>
                    Quay lại
                  </Button>
                  {submitButton}
                </div>
              </div>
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
