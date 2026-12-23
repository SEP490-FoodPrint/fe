import { ChevronLeftRounded, ChevronRightRounded, ScheduleRounded } from "@mui/icons-material"
import { Button, IconButton, Tooltip } from "@mui/material"
import { useState } from "react"
import { generatePath, Link as RouterLink } from "react-router-dom"
import { NO_DATA_TEXT } from "src/constants/ui"
import ROUTER from "src/router/ROUTER"
import { vietnamTodayISO } from "src/utils/menuDays"
import {
  BATCH_NUMBERS, BATCH_STATUS_LABELS, DEFAULT_WEEK_LABELS,
  formatDayLabel, formatWeekRange, getEmptyCellLabel, getVisibleBatchStatus,
} from "../forecastView"
import styles from "../SupplyForecast.module.scss"
import grid from "./WeekGrid.module.scss"
import BatchDetailModal from "./BatchDetailModal"

/** Thẻ hiện tối đa ngần này nguyên liệu để mọi thẻ cao bằng nhau; phần còn lại xem ở "Xem chi tiết". */
const VISIBLE_ITEMS = 3

function BatchCell({ day, batch, forecastPaused, schoolName, isToday, place }) {
  const [detailOpen, setDetailOpen] = useState(false)
  const status = getVisibleBatchStatus(day.menuStatus, batch?.status, forecastPaused)
  const todayClass = isToday ? grid.today : ""
  if (status === "NONE") {
    return (
      <div role="cell" className={`${grid.cell} ${todayClass}`} style={place}>
        <div className={`${grid.card} ${grid.empty}`}>
          <p>{getEmptyCellLabel(day, batch?.status, forecastPaused)}</p>
        </div>
      </div>
    )
  }

  // Đã giao: trường đã kiểm tra xong mọi chuyến của đợt; vẫn có đơn để xem như Đã đặt.
  const ordered = status === "ORDERED" || status === "DELIVERED"
  const toneClass = status === "DELIVERED" ? grid.delivered : ordered ? grid.ordered : grid.forecast
  const orders = ordered ? (batch.orders ?? []) : []
  const firstOrderId = orders.find(order => order.requestId != null)?.requestId
  const firstOrderPath = firstOrderId == null ? null : generatePath(ROUTER.SUPPLIER_ORDER_DETAIL, {
    id: encodeURIComponent(firstOrderId),
  })
  const items = batch.items ?? []
  const hidden = items.length - VISIBLE_ITEMS
  return (
    <div role="cell" className={`${grid.cell} ${todayClass}`} style={place}>
      <article className={`${grid.card} ${toneClass}`}>
        <header className={grid.cardHead}>
          <span className={grid.status}>{BATCH_STATUS_LABELS[status]}</span>
          <span className={grid.time}>
            <ScheduleRounded fontSize="inherit" aria-hidden="true" />
            {batch.deliveryTime || NO_DATA_TEXT}
          </span>
        </header>
        {items.length ? (
          <ul className={grid.items} aria-label="Nguyên liệu giao">
            {items.slice(0, VISIBLE_ITEMS).map(item => (
              <li key={item.ingredientEntryId}>
                <Tooltip title={item.name || ""} placement="top" disableInteractive>
                  <span>{item.name || NO_DATA_TEXT}</span>
                </Tooltip>
              </li>
            ))}
            {hidden > 0 && <li className={grid.more}>+{hidden} nguyên liệu khác</li>}
          </ul>
        ) : <p className={grid.noItems}>{NO_DATA_TEXT}</p>}
        <footer className={grid.actions}>
          <Button size="small" variant="outlined" aria-haspopup="dialog" onClick={() => setDetailOpen(true)}>
            Xem chi tiết
          </Button>
          {firstOrderPath && (
            <Button size="small" component={RouterLink} to={firstOrderPath}>
              Xem đơn
            </Button>
          )}
        </footer>
      </article>
      <BatchDetailModal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        date={day.date}
        batch={batch}
        schoolName={schoolName}
        firstOrderPath={firstOrderPath}
      />
    </div>
  )
}

export default function WeekGrid({ schoolName, week, weekStart, forecastPaused, onShift, loadState }) {
  const days = week?.days
  const defaultReason = DEFAULT_WEEK_LABELS[week?.defaultWeekReason]
  const today = vietnamTodayISO()
  const todayIndex = days?.findIndex(day => day.date === today) ?? -1
  return (
    <section className={styles.surface} aria-labelledby="forecast-week-title">
      <div className={grid.header}>
        <div className={grid.heading}>
          <h2 id="forecast-week-title">Khung tuần · {schoolName || NO_DATA_TEXT}</h2>
          {defaultReason && <p className={grid.subtitle}>{defaultReason}</p>}
        </div>
        <div className={grid.weekNav} aria-label="Chọn tuần">
          <IconButton size="small" aria-label="Tuần trước" disabled={!weekStart} onClick={() => onShift(-1)}>
            <ChevronLeftRounded fontSize="small" />
          </IconButton>
          <strong aria-live="polite">{formatWeekRange(weekStart)}</strong>
          <IconButton size="small" aria-label="Tuần sau" disabled={!weekStart} onClick={() => onShift(1)}>
            <ChevronRightRounded fontSize="small" />
          </IconButton>
        </div>
      </div>
      {loadState}
      {days?.length > 0 && (
        <>
          <ul className={grid.legend} aria-label="Chú thích trạng thái">
            <li><span className={grid.forecast} aria-hidden="true" /> Dự trù · Lượng giả định</li>
            <li><span className={grid.ordered} aria-hidden="true" /> Đã đặt · Yêu cầu nhập hàng</li>
            <li><span className={grid.delivered} aria-hidden="true" /> Đã giao · Trường đã kiểm tra xong</li>
            {todayIndex >= 0 && <li><span className={grid.todaySwatch} aria-hidden="true" /> Hôm nay</li>}
          </ul>
          <div className={grid.scroll} tabIndex={0} role="region" aria-label="Lịch giao theo ngày">
            <div
              className={grid.board}
              role="table"
              aria-labelledby="forecast-week-title"
              style={{ "--day-count": days.length, "--batch-count": BATCH_NUMBERS.length }}
            >
              {todayIndex >= 0 && (
                <div className={grid.todayFrame} style={{ gridColumn: todayIndex + 2 }} aria-hidden="true" />
              )}
              <div role="row" className={grid.row}>
                <div role="columnheader" className={grid.corner} style={{ gridColumn: 1, gridRow: 1 }}>
                  Đợt giao
                </div>
                {days.map((day, index) => (
                  <div
                    key={day.date}
                    role="columnheader"
                    className={`${grid.dayHead} ${index === todayIndex ? grid.today : ""}`}
                    aria-current={index === todayIndex ? "date" : undefined}
                    style={{ gridColumn: index + 2, gridRow: 1 }}
                  >
                    <span>{formatDayLabel(day.date)}</span>
                    {index === todayIndex && <span className={grid.todayBadge}>Hôm nay</span>}
                  </div>
                ))}
              </div>
              {BATCH_NUMBERS.map((batchNo, row) => (
                <div key={batchNo} role="row" className={grid.row}>
                  <div role="rowheader" className={grid.batchHead} style={{ gridColumn: 1, gridRow: row + 2 }}>
                    <span className={grid.batchNo}>{batchNo}</span>
                    Đợt {batchNo}
                  </div>
                  {days.map((day, index) => (
                    <BatchCell
                      key={day.date}
                      day={day}
                      batch={day.batches?.find(batch => batch.batchNo === batchNo)}
                      forecastPaused={forecastPaused}
                      schoolName={schoolName}
                      isToday={index === todayIndex}
                      place={{ gridColumn: index + 2, gridRow: row + 2 }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
      {week && !days?.length && <p className={styles.muted}>{NO_DATA_TEXT}</p>}
    </section>
  )
}
