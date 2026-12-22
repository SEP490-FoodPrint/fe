import { Alert, Button, LinearProgress } from "@mui/material"
import { useEffect, useState } from "react"
import { NO_DATA_TEXT } from "src/constants/ui"
import SupplyForecastService from "src/services/SupplyForecastService"
import SchoolTimeline from "./component/SchoolTimeline"
import WeekGrid from "./component/WeekGrid"
import { shiftWeek } from "./forecastView"
import styles from "./SupplyForecast.module.scss"

function LoadState({ loading, error, onRetry }) {
  if (loading) return <LinearProgress aria-label="Đang tải lịch cung cấp" />
  if (!error) return null
  return (
    <Alert severity="error" action={<Button onClick={onRetry}>Thử lại</Button>}>
      {error}
    </Alert>
  )
}

export default function SupplyForecast() {
  const [selectedId, setSelectedId] = useState(null)
  const [requestedWeek, setRequestedWeek] = useState(null)
  const [timeline, setTimeline] = useState(null)
  const [weekResult, setWeekResult] = useState(null)
  const [listRetry, setListRetry] = useState(0)
  const [weekRetry, setWeekRetry] = useState(0)

  const schools = timeline?.data?.schools
  const school = schools?.find(item => item.schoolId === selectedId) ?? schools?.[0]
  const schoolId = school?.schoolId
  const weekKey = JSON.stringify([schoolId, requestedWeek, weekRetry])
  const currentWeek = weekResult?.key === weekKey ? weekResult : null
  const week = currentWeek?.data
  const weekStart = week?.weekStart ?? requestedWeek
  const listKey = JSON.stringify([weekStart, listRetry])
  const timelineLoading = timeline?.key !== listKey
  const intakePaused = Boolean(timeline?.data?.intakePaused || week?.intakePaused)
  const forecastPaused =
    intakePaused || (week?.school?.relationshipStatus ?? school?.relationshipStatus) === "SUSPENDED"

  useEffect(() => {
    const controller = new AbortController()
    SupplyForecastService.listSchools(weekStart, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setTimeline({ key: listKey, data })
      })
      .catch(error => {
        if (controller.signal.aborted) return
        setTimeline(previous => ({
          key: listKey,
          data: previous?.data,
          error: error.message || "Không thể tải danh sách trường.",
        }))
      })
    return () => controller.abort()
  }, [weekStart, listKey])

  useEffect(() => {
    if (!schoolId) return
    const controller = new AbortController()
    SupplyForecastService.getSchoolWeek(schoolId, requestedWeek, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setWeekResult({ key: weekKey, data })
      })
      .catch(error => {
        if (controller.signal.aborted) return
        setWeekResult({ key: weekKey, error: error.message || "Không thể tải khung tuần." })
      })
    return () => controller.abort()
  }, [schoolId, requestedWeek, weekKey])

  return (
    <div className={styles.page}>
      <h1>Lịch cung cấp</h1>
      {intakePaused && (
        <Alert severity="warning">Bạn đang bị tạm dừng nhận đơn — không hiển thị dự trù</Alert>
      )}
      <section className={styles.surface} aria-labelledby="forecast-schools-title">
        <h2 id="forecast-schools-title">Lịch gửi đơn theo trường</h2>
        <LoadState
          loading={timelineLoading}
          error={timeline?.error}
          onRetry={() => setListRetry(value => value + 1)}
        />
        {schools?.length > 0 && (
          <SchoolTimeline
            schools={schools}
            selectedId={schoolId}
            onSelect={setSelectedId}
            showWeekSummary={Boolean(weekStart && timeline.data.weekStart === weekStart)}
          />
        )}
        {!timelineLoading && !timeline?.error && !schools?.length && (
          <p className={styles.muted}>
            {schools ? "Chưa có trường nào có hợp đồng với bạn" : NO_DATA_TEXT}
          </p>
        )}
      </section>
      {school && (
        <WeekGrid
          schoolName={week?.school?.schoolName || school.schoolName}
          week={week}
          weekStart={weekStart}
          forecastPaused={forecastPaused}
          onShift={offset => setRequestedWeek(shiftWeek(weekStart, offset))}
          loadState={
            currentWeek && !currentWeek.error && !week ? (
              <p className={styles.muted}>{NO_DATA_TEXT}</p>
            ) : (
              <LoadState
                loading={!currentWeek}
                error={currentWeek?.error}
                onRetry={() => setWeekRetry(value => value + 1)}
              />
            )
          }
        />
      )}
    </div>
  )
}
