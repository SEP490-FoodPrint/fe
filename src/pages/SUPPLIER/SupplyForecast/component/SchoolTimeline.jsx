import { ButtonBase, Chip } from "@mui/material"
import { NO_DATA_TEXT } from "src/constants/ui"
import { buildSendTimeline, SUSPENDED_LABEL, TIMELINE_MENU_LABELS } from "../forecastView"
import styles from "./SchoolTimeline.module.scss"

export default function SchoolTimeline({ schools, selectedId, onSelect, showWeekSummary }) {
  return (
    <ol className={styles.timeline} role="list">
      {buildSendTimeline(schools).map(({ school, batchNo, start, end }) => {
        const summary = showWeekSummary ? school.week : null
        const menuLabel = TIMELINE_MENU_LABELS[summary?.menuStatus]
        // Cả tuần nghỉ bán trú: không có ô cần đặt nên không hiện "0/0 đã đặt".
        const weekPaused = summary?.menuStatus === "MEAL_PAUSED"
        const hasCounts = !weekPaused && summary?.orderedCells != null && summary?.totalCells != null

        return (
          <li key={`${school.schoolId}-${batchNo}`} className={styles.entry}>
            <ButtonBase
              className={styles.entryButton}
              aria-pressed={school.schoolId === selectedId}
              onClick={() => onSelect(school.schoolId)}
            >
              {start ? (
                <time className={styles.sendTime} dateTime={start}>{start}</time>
              ) : (
                <span className={styles.unconfigured}>Chưa cấu hình giờ gửi đơn</span>
              )}
              <span className={styles.rail} aria-hidden="true" />
              <span className={styles.card}>
                <span className={styles.details}>
                  <strong>{school.schoolName || NO_DATA_TEXT}</strong>
                  <Chip component="span" size="small" variant="outlined" label={`Đợt ${batchNo}`} />
                </span>
                <span className={`${styles.details} ${styles.summary}`}>
                  <span>{end ? `Giao trước ${end}` : NO_DATA_TEXT}</span>
                  {!weekPaused && (
                    <span>{hasCounts ? `${summary.orderedCells}/${summary.totalCells} đã đặt` : NO_DATA_TEXT}</span>
                  )}
                </span>
                {school.relationshipStatus === "SUSPENDED" && (
                  <Chip component="span" size="small" label={SUSPENDED_LABEL} />
                )}
                {menuLabel && (
                  <Chip component="span" size="small" label={menuLabel} color={weekPaused ? "default" : "warning"} />
                )}
              </span>
            </ButtonBase>
          </li>
        )
      })}
    </ol>
  )
}
