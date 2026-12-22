import {
  Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from "@mui/material"
import { useState } from "react"
import { generatePath, Link as RouterLink } from "react-router-dom"
import { NO_DATA_TEXT } from "src/constants/ui"
import ROUTER from "src/router/ROUTER"
import {
  BATCH_NUMBERS, BATCH_STATUS_LABELS, DEFAULT_WEEK_LABELS,
  formatDayLabel, formatWeekRange, getEmptyCellLabel, getVisibleBatchStatus,
} from "../forecastView"
import styles from "../SupplyForecast.module.scss"
import BatchDetailModal from "./BatchDetailModal"

function BatchCell({ day, batch, forecastPaused, schoolName }) {
  const [detailOpen, setDetailOpen] = useState(false)
  const status = getVisibleBatchStatus(day.menuStatus, batch?.status, forecastPaused)
  if (status === "NONE") {
    return (
      <TableCell className={styles.dayCell}>
        <p className={styles.muted}>{getEmptyCellLabel(day, batch?.status, forecastPaused)}</p>
      </TableCell>
    )
  }

  const ordered = status === "ORDERED"
  const orders = ordered ? (batch.orders ?? []) : []
  const firstOrderId = orders.find(order => order.requestId != null)?.requestId
  const firstOrderPath = firstOrderId == null ? null : generatePath(ROUTER.SUPPLIER_ORDER_DETAIL, {
    id: encodeURIComponent(firstOrderId),
  })
  return (
    <TableCell className={styles.dayCell}>
      <div className={`${styles.batchCard} ${ordered ? styles.ordered : styles.forecast}`}>
        <strong>{BATCH_STATUS_LABELS[status]}</strong>
        <p className={styles.muted}>
          {batch.deliveryTime ? `Giao lúc ${batch.deliveryTime}` : NO_DATA_TEXT}
        </p>
        {batch.items?.length ? (
          <ul className={styles.ingredients}>
            {batch.items.map(item => (
              <li key={item.ingredientEntryId}>
                {item.name || NO_DATA_TEXT}
              </li>
            ))}
          </ul>
        ) : <p className={styles.muted}>{NO_DATA_TEXT}</p>}
        <div className={styles.batchActions}>
          <Button size="small" variant="outlined" aria-haspopup="dialog" onClick={() => setDetailOpen(true)}>
            Xem chi tiết
          </Button>
          {firstOrderPath && (
            <Button size="small" component={RouterLink} to={firstOrderPath}>
              Xem đơn
            </Button>
          )}
        </div>
      </div>
      <BatchDetailModal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        date={day.date}
        batch={batch}
        schoolName={schoolName}
        firstOrderPath={firstOrderPath}
      />
    </TableCell>
  )
}

export default function WeekGrid({ schoolName, week, weekStart, forecastPaused, onShift, loadState }) {
  const days = week?.days
  const defaultReason = DEFAULT_WEEK_LABELS[week?.defaultWeekReason]
  return (
    <section className={styles.surface} aria-labelledby="forecast-week-title">
      <div className={styles.sectionHeader}>
        <h2 id="forecast-week-title">Khung tuần · {schoolName || NO_DATA_TEXT}</h2>
        <div className={styles.weekNavigation} aria-label="Chọn tuần">
          <Button size="small" variant="outlined" disabled={!weekStart} onClick={() => onShift(-1)}>
            ◀ Tuần trước
          </Button>
          <strong aria-live="polite">{formatWeekRange(weekStart)}</strong>
          <Button size="small" variant="outlined" disabled={!weekStart} onClick={() => onShift(1)}>
            Tuần sau ▶
          </Button>
        </div>
      </div>
      {loadState}
      {defaultReason && <p className={styles.muted}>{defaultReason}</p>}
      {days?.length > 0 && (
        <>
          <ul className={styles.legend} aria-label="Chú thích trạng thái">
            <li><span className={styles.forecast} aria-hidden="true" /> Dự trù · Lượng giả định</li>
            <li><span className={styles.ordered} aria-hidden="true" /> Đã đặt · Yêu cầu nhập hàng</li>
          </ul>
          <TableContainer className={styles.tableScroll} tabIndex={0} role="region" aria-label="Lịch giao theo ngày">
            <Table size="small" aria-labelledby="forecast-week-title">
              <TableHead>
                <TableRow>
                  <TableCell scope="col">Đợt giao</TableCell>
                  {days.map(day => (
                    <TableCell key={day.date} scope="col" className={styles.dayHeading}>
                      {formatDayLabel(day.date)}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {BATCH_NUMBERS.map(batchNo => (
                  <TableRow key={batchNo}>
                    <TableCell component="th" scope="row" className={styles.batchHeading}>
                      Đợt {batchNo}
                    </TableCell>
                    {days.map(day => (
                      <BatchCell
                        key={day.date}
                        day={day}
                        batch={day.batches?.find(batch => batch.batchNo === batchNo)}
                        forecastPaused={forecastPaused}
                        schoolName={schoolName}
                      />
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
      {week && !days?.length && <p className={styles.muted}>{NO_DATA_TEXT}</p>}
    </section>
  )
}
