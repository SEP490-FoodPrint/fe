import InlineError from "src/components/InlineError"
import React, { useMemo, useState } from "react"
import { IconButton } from "@mui/material"
import { CalendarDays, Eye, RotateCcw, Trash2 } from "lucide-react"
import { FilterPills, InlineSelect, PageTitleBar, ToolbarRow } from "src/components/ListToolbar"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import { formatDateVN } from "src/services/MenuService/adapter"
import { sortWeeksCurrentFirst, statusTone, visibleAcademicWeeks, weekMenuGroups, weekSchoolDates } from "src/services/MenuService/academicWeekView"
import { isDraftMenuDeletable } from "../menuEditable"
import RevisionHistoryDialog from "./RevisionHistoryDialog"
import styles from "./MenuYearWeeksTable.module.scss"

export default function MenuYearWeeksTable({
  academicYears = [],
  academicYear = "",
  onYearChange,
  onSelectWeek,
  onDeleteDraft,
  loading = false,
  error = "",
  onRetry,
  action,
  weekMenus = {},
}) {
  const year = academicYears.find((item) => item.academicYear === academicYear)
  const [weekFilter, setWeekFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [showAll, setShowAll] = useState(false)
  // Toàn bộ tuần của năm học do BE cấp (từ ngày bắt đầu đến kết thúc), lớn đến bé.
  const availableWeeks = useMemo(() => [...(year?.weeks || [])].sort((a, b) => String(b.weekStartDate).localeCompare(String(a.weekStartDate))), [year])
  // Mặc định chỉ đến tuần hiện tại (tuần hiện tại trên đầu); bấm "Hiển thị N tuần" để xem đủ.
  // Tuần tương lai đã có thực đơn (vd. đang lập/chờ duyệt tuần sau) vẫn hiện, đứng trên tuần hiện tại.
  const pastWeeks = useMemo(() => {
    const visible = visibleAcademicWeeks(year)
    const shown = new Set(visible.map((week) => week.weekStartDate))
    const upcoming = availableWeeks.filter(
      (week) => !shown.has(week.weekStartDate) && (weekMenus[week.weekStartDate] || []).length > 0,
    )
    return [...upcoming, ...sortWeeksCurrentFirst(visible)]
  }, [year, availableWeeks, weekMenus])
  const listWeeks = showAll ? availableWeeks : pastWeeks
  const weekRows = useMemo(() => (weekFilter ? availableWeeks : listWeeks)
    .filter((week) => !weekFilter || week.weekStartDate === weekFilter)
    .map((week) => {
      const schoolDates = weekSchoolDates(week, year?.holidays)
      const allGroups = weekMenuGroups(weekMenus[week.weekStartDate] || [], schoolDates)
      const groups = !statusFilter ? allGroups
        : statusFilter === "EMPTY" ? (allGroups.length ? [] : allGroups)
          : allGroups.filter((group) => group.status === statusFilter)
      return { week, schoolDates, groups, hidden: statusFilter && !(statusFilter === "EMPTY" ? !allGroups.length : groups.length) }
    })
    .filter((row) => !row.hidden), [availableWeeks, listWeeks, weekFilter, statusFilter, weekMenus, year])
  const weeks = weekRows

  // Popup lịch sử yêu cầu chỉnh sửa của BGH (nhận xét có thể dài và nhiều lần nếu sửa đi sửa lại)
  const [revisionDialog, setRevisionDialog] = useState(null)
  const WEEKDAY = ["CN", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"]
  const openRevisions = (event, week, group, label) => {
    event.stopPropagation()
    const dayLabels = {}
    for (const row of weekMenus[week.weekStartDate] || []) {
      if ((row.weeklyMenuId || row.id) !== group.id || !row.menuDayId || !row.rawDate) continue
      const day = new Date(`${row.rawDate}T00:00:00Z`)
      dayLabels[row.menuDayId] = `${WEEKDAY[day.getUTCDay()]} ${row.rawDate.slice(8, 10)}/${row.rawDate.slice(5, 7)}`
    }
    setRevisionDialog({ menuId: group.id, title: `${label}${group.scope ? ` · ${group.scope}` : ""}`, dayLabels })
  }
  const revisionCell = (week, group, label) => {
    if (!group) return <span className={styles.muted}>—</span>
    const needsRevision = group.status === "REVISION_REQUESTED"
    return (
      <button
        type="button"
        className={needsRevision ? styles.revisionButton : styles.historyButton}
        onClick={(event) => openRevisions(event, week, group, label)}
        aria-label={`Xem yêu cầu chỉnh sửa của BGH cho ${label}${group.scope ? `, ${group.scope}` : ""}`}
      >
        {needsRevision ? "Xem yêu cầu" : "Lịch sử nhận xét"}
      </button>
    )
  }
  // Thống kê số thực đơn tuần (mỗi nhóm khối một thực đơn) trong cả năm học đang chọn.
  const stats = useMemo(() => {
    const groups = availableWeeks.flatMap((week) => weekMenuGroups(weekMenus[week.weekStartDate] || [], weekSchoolDates(week, year?.holidays)))
    const count = (status) => groups.filter((group) => group.status === status).length
    const emptyWeeks = availableWeeks.filter((week) => !(weekMenus[week.weekStartDate] || []).length).length
    return { total: groups.length, draft: count("DRAFT"), pendingApproval: count("PENDING_APPROVAL"), approved: count("APPROVED"), revisionRequested: count("REVISION_REQUESTED"), incomplete: count("INCOMPLETE"), emptyWeeks }
  }, [availableWeeks, weekMenus, year])
  const changeYear = (value) => { setWeekFilter(""); onYearChange(value) }

  return (
    <section className={styles.section} aria-label="Danh sách tuần theo năm học">
      <PageTitleBar icon={<CalendarDays size={20} />} title="Danh Sách Thực Đơn" actions={action} />
      <ToolbarRow
        divider
        left={
          <FilterPills
            ariaLabel="Lọc thực đơn theo trạng thái"
            value={statusFilter || "all"}
            onChange={(value) => setStatusFilter(value === "all" ? "" : value)}
            items={[
              { id: "all", label: "Tất cả", count: stats.total },
              { id: "DRAFT", label: "Bản nháp", count: stats.draft },
              { id: "PENDING_APPROVAL", label: "Chờ duyệt", count: stats.pendingApproval },
              { id: "APPROVED", label: "Đã duyệt", count: stats.approved },
              { id: "REVISION_REQUESTED", label: "Cần chỉnh sửa", count: stats.revisionRequested },
              { id: "INCOMPLETE", label: "Chưa đủ thực đơn", count: stats.incomplete },
              { id: "EMPTY", label: "Chưa tạo", count: stats.emptyWeeks },
            ]}
          />
        }
        right={
          <>
            <InlineSelect
              name="Năm học"
              value={academicYear || ""}
              disabled={loading || !academicYears.length}
              options={academicYears.length ? academicYears.map((item) => ({ value: item.academicYear, label: item.academicYear })) : [{ value: "", label: "Chưa có năm học" }]}
              onChange={changeYear}
              minWidth={170}
            />
            <InlineSelect
              name="Tuần"
              value={weekFilter || "all"}
              disabled={loading || !availableWeeks.length}
              options={[
                { value: "all", label: "Tất cả" },
                ...availableWeeks.map((week) => ({ value: week.weekStartDate, label: `${week.weekLabel || `Tuần ${week.weekNumber}`}${week.isCurrentWeek ? " (hiện tại)" : ""}` })),
              ]}
              onChange={(value) => setWeekFilter(value === "all" ? "" : value)}
              minWidth={200}
            />
            <IconButton aria-label="Xóa lọc" title="Xóa lọc" size="small" disabled={!weekFilter && !statusFilter} onClick={() => { setWeekFilter(""); setStatusFilter("") }}>
              <RotateCcw size={16} aria-hidden="true" />
            </IconButton>
          </>
        }
      />
      {loading ? (
        <div className={styles.notice} role="status"><FoodPrintLoading /></div>
      ) : error ? (
        <InlineError messages={error} onRetry={onRetry} />
      ) : !weeks.length ? (
        <p className={styles.notice} role="status">{year ? (availableWeeks.length ? "Không có tuần nào phù hợp bộ lọc." : "Năm học này chưa có tuần học được cấu hình.") : "Trường chưa có cấu hình năm học. Vui lòng liên hệ Ban Giám Hiệu."}</p>
      ) : (
        <div className={styles.card}>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className={styles.srOnly}>Danh sách tuần năm học {academicYear}</caption>
              <colgroup>
                <col className={styles.colWeek} />
                <col className={styles.colTime} />
                <col className={styles.colScope} />
                <col className={styles.colStatus} />
                <col className={styles.colRevision} />
                <col className={styles.colCount} />
                <col className={styles.colAction} />
              </colgroup>
              <thead><tr><th scope="col">Tuần học</th><th scope="col">Thời gian</th><th scope="col">Khối</th><th scope="col">Trạng thái</th><th scope="col" className={styles.revisionCol}>Nhận xét của BGH</th><th scope="col" className={styles.num}>Số món</th><th scope="col" className={styles.actionCell}><span className={styles.srOnly}>Thao tác</span></th></tr></thead>
              {weeks.map(({ week, schoolDates, groups }) => {
                const rows = groups.length ? groups : [null]
                const label = week.weekLabel || `Tuần ${week.weekNumber}`
                return (
                  <tbody key={week.weekStartDate} className={week.isCurrentWeek ? styles.currentWeek : undefined} onClick={() => onSelectWeek(week)}>
                    {rows.map((group, index) => (
                      <tr key={group?.id || "empty"}>
                        {index === 0 && (
                          <th scope="row" rowSpan={rows.length} className={styles.weekCell}>
                            <span className={styles.weekName}>{label}</span>
                            <span className={styles.weekTags}>
                              {week.isCurrentWeek && <span className={styles.currentLabel}>Hiện tại</span>}
                              {schoolDates.length < 5 && <span className={styles.holidayNote}>{5 - schoolDates.length} ngày nghỉ</span>}
                            </span>
                          </th>
                        )}
                        {index === 0 && (
                          <td rowSpan={rows.length} className={styles.timeCell}>
                            <span className={styles.date}>{formatDateVN(week.weekStartDate)}</span>
                            <span className={styles.dateDivider} aria-hidden="true">→</span>
                            <span className={styles.date}>{formatDateVN(week.weekEndDate)}</span>
                          </td>
                        )}
                        <td>{group ? <span className={styles.scope}>{group.scope || "Chưa gán khối"}</span> : <span className={styles.muted}>—</span>}</td>
                        <td>
                          <span className={`${styles.statusBadge} ${styles[statusTone(group?.status || "EMPTY")]}`}><i className={styles.badgeDot} aria-hidden="true" />{group?.label || "Chưa tạo"}</span>
                        </td>
                        <td className={styles.revisionCol}>{revisionCell(week, group, label)}</td>
                        <td className={styles.num}>{group ? <span className={styles.dishPill}>{group.dishCount.toLocaleString("vi-VN")}</span> : <span className={styles.muted}>—</span>}</td>
                        <td className={styles.actionCell}>
                          <div className={styles.actionButtons}>
                            {onDeleteDraft && isDraftMenuDeletable(group) && (
                              <button
                                type="button"
                                className={`${styles.iconButton} ${styles.deleteIconButton}`}
                                title={`Xóa bản nháp ${label}${group.scope ? ` · ${group.scope}` : ""}`}
                                aria-label={`Xóa bản nháp ${label}${group.scope ? `, ${group.scope}` : ""}`}
                                onClick={(event) => {
                                  event.stopPropagation()
                                  onDeleteDraft({
                                    id: group.id,
                                    title: `Thực đơn dinh dưỡng ${label.toLowerCase()}`,
                                    targetScope: group.scope || "",
                                  })
                                }}
                              >
                                <Trash2 size={16} aria-hidden="true" />
                              </button>
                            )}
                            {index === 0 && (
                              <button type="button" className={styles.iconButton} title="Xem thực đơn" aria-label={`Xem thực đơn ${label}`}>
                                <Eye size={18} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                )
              })}
            </table>
          </div>
          {!weekFilter && !statusFilter && availableWeeks.length > pastWeeks.length && (
            <div className={styles.moreRow}>
              <button type="button" className={styles.moreButton} onClick={() => setShowAll((value) => !value)}>
                {showAll ? "Chỉ hiển thị đến tuần hiện tại" : `Hiển thị ${availableWeeks.length.toLocaleString("vi-VN")} tuần`}
              </button>
            </div>
          )}
        </div>
      )}
      <RevisionHistoryDialog
        open={Boolean(revisionDialog)}
        menuId={revisionDialog?.menuId}
        title={revisionDialog?.title}
        dayLabels={revisionDialog?.dayLabels}
        onClose={() => setRevisionDialog(null)}
      />
    </section>
  )
}
