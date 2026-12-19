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

/** Trùng thông báo backend khi Ban Giám hiệu chưa đặt mốc nhận hàng Đợt 1. */
const RECEIPT_TIME_MISSING =
  'Ban Giám hiệu chưa cấu hình mốc "Nhận đơn hàng đợt 1" ở màn Lịch nhắc việc. Nhờ Ban Giám hiệu cấu hình rồi tạo yêu cầu tuần.'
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
  // Cột phần mẫu chỉ hiện khi có nguyên liệu được đặt thêm để lưu mẫu (món có mẻ quá nhỏ).
  const hasSample = supplier.items.some(item => item.sampleTotal > 0)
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
            {hasSample && (
              <TableCell align="right">
                <Tooltip title="Đặt thêm một phần mẫu cho món có mẻ quá nhỏ, không cắt được phần lưu mẫu từ lượng theo suất. Đã gồm trong số lượng từng ngày. Mỗi lô lưu một mẫu: nhà cung cấp giao nhiều lô thì phần mẫu của các lô thêm được bù ở Đợt 2.">
                  <span>Phần mẫu</span>
                </Tooltip>
              </TableCell>
            )}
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
                  {item.sampleByDate?.[date] > 0 && (
                    <span className={styles.sampleNote}>gồm {formatQty(item.sampleByDate[date])} mẫu</span>
                  )}
                </TableCell>
              ))}
              {hasSample && (
                <TableCell align="right" className={item.sampleTotal > 0 ? lt.num : lt.muted}>
                  {item.sampleTotal > 0 ? `+${formatQty(item.sampleTotal)}` : "—"}
                </TableCell>
              )}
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

/** Một yêu cầu tuần đã tạo: mọi ngày giao theo giờ chung (mốc "Nhận đơn hàng Đợt 1" của Ban Giám hiệu lúc tạo). */
function CreatedWeek({ week }) {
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
                  <TableCell>Hạn giao</TableCell>
                  <TableCell>Trạng thái</TableCell>
                  <TableCell>Phiếu giao</TableCell>
                  <TableCell>Xe · tài xế</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {week.days.map(day => {
                  return (
                    <TableRow key={day.date} hover>
                      <TableCell>
                        <DayCell iso={day.date} />
                      </TableCell>
                      <TableCell>
                        <span className={lt.num}>{day.deliveryTime}</span>
                      </TableCell>
                      <TableCell>{fullLabel(day.statusLabel)}</TableCell>
                      <TableCell className={day.delivery ? "" : lt.muted}>
                        {day.delivery?.deliveryNo || "Chưa có"}
                      </TableCell>
                      {/* NCC có thể sửa xe, tài xế riêng cho từng ngày tới khi trường xác nhận xe đến. */}
                      <TableCell className={day.delivery?.vehiclePlate ? "" : lt.muted}>
                        {day.delivery?.vehiclePlate ? (
                          <>
                            {day.delivery.vehiclePlate}
                            {day.delivery.driverName ? ` · ${day.delivery.driverName}` : ""}
                            {day.delivery.driverPhone ? (
                              <>
                                {" · "}
                                <a href={`tel:${day.delivery.driverPhone}`}>{formatPhone(day.delivery.driverPhone)}</a>
                              </>
                            ) : null}
                          </>
                        ) : (
                          "Chưa có"
                        )}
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
}

export default function WeeklyBatch1View({ initialDate, todayStr, onBack, onCreated }) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(initialDate || addDaysIso(todayStr, 7)))
  const [weeks, setWeeks] = useState([])
  const [demand, setDemand] = useState(null)
  const [demandError, setDemandError] = useState("")
  const [loading, setLoading] = useState(false)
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

  // Giờ giao chung cả tuần = mốc "Nhận đơn hàng Đợt 1" của Ban Giám hiệu; chưa cấu hình thì không tạo được.
  const deliveryTime = demand?.deliveryTime || ""

  const handleCreate = async () => {
    if (!deliveryTime) {
      notice({ msg: RECEIPT_TIME_MISSING, isSuccess: false })
      return
    }
    const days = dates.map(date => ({ date }))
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

  const canCreate = !weeks.length && demand && dates.length > 0 && demand.suppliers.length > 0

  const submitButton = (
    <Button
      variant="contained"
      disableElevation
      startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <Send size={16} />}
      disabled={submitting || !deliveryTime}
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
            Đã gửi yêu cầu cho nhà cung cấp. Giờ giao áp dụng chung theo mốc Ban Giám hiệu đã cấu hình.
          </Alert>
          {weeks.map(week => (
            <CreatedWeek key={week.id} week={week} />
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

            {deliveryTime ? (
              <Alert severity="info" variant="outlined" icon={<Clock size={18} />} className={styles.notice}>
                Hạn giao mọi ngày trong tuần: <strong>{deliveryTime}</strong>, theo mốc &quot;Nhận đơn hàng Đợt 1&quot;
                Ban Giám hiệu đặt ở màn Lịch nhắc việc. Nhà cung cấp giao đúng hoặc sớm hơn; quá hạn trường không nhận
                hàng.
              </Alert>
            ) : (
              <Alert severity="warning" variant="outlined" className={styles.notice}>
                {RECEIPT_TIME_MISSING}
              </Alert>
            )}

            <Section title="1. Số suất từng ngày">
              <div className={lt.tableWrap}>
                <Table size="small" className={lt.dataTable}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Ngày giao</TableCell>
                      <TableCell>Hạn giao</TableCell>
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
                          <span className={lt.num}>{deliveryTime || "Chưa có"}</span>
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
