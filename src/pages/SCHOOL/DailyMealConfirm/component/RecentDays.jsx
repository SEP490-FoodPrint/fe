import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import { Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from "@mui/material"
import dayjs from "dayjs"
import { mealLabel, orderMealCodes } from "src/utils/schoolMeals"
import styles from "./RecentDays.module.scss"

const WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"]

/** Lịch sử các ngày trước (mới nhất trước), phân trang 10 ngày/trang. */
export default function RecentDays({ items, today, pageSize = 10, meals = [], activeMeals = [] }) {
  const [page, setPage] = useState(1)

  const mealList = useMemo(() => {
    const codes = orderMealCodes(
      [...activeMeals.map(m => m.code), ...items.map(i => i.mealType)],
      meals,
    )
    return codes.map(code => ({
      type: code,
      label: mealLabel(code, meals),
    }))
  }, [activeMeals, items, meals])

  const allDays = useMemo(() => {
    const map = new Map()
    for (const item of items) {
      const date = dayjs(item.mealDate).format("YYYY-MM-DD")
      if (date >= today) continue
      if (!map.has(date)) map.set(date, {})
      map.get(date)[item.mealType] = item
    }
    return [...map.entries()].sort(([a], [b]) => b.localeCompare(a))
  }, [items, today])

  const totalPages = Math.max(1, Math.ceil(allDays.length / pageSize))
  const currentPage = Math.min(page, totalPages)

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const pagedDays = useMemo(
    () => allDays.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [allDays, currentPage, pageSize],
  )

  return (
    <section className={styles.section} aria-labelledby="recent-days-title">
      <div className={styles.head}>
        <h2 id="recent-days-title" className={styles.title}>Lịch sử báo suất ăn gần đây</h2>
        <div className={styles.legend} aria-label="Chú thích trạng thái">
          <span className={`${styles.legendItem} ${styles.done}`}>Đã gửi</span>
          <span className={`${styles.legendItem} ${styles.draft}`}>Bản nháp</span>
          <span className={`${styles.legendItem} ${styles.none}`}>Không báo</span>
        </div>
      </div>
      {!allDays.length ? (
        <div className={styles.emptyBox}>Chưa có ngày nào được báo suất ăn.</div>
      ) : (
        <>
          <TableContainer className={styles.tableWrap}>
            <Table size="small" aria-label="Lịch sử báo suất ăn gần đây">
              <TableHead className={styles.tableHead}>
                <TableRow>
                  <TableCell>Ngày học</TableCell>
                  {mealList.map(meal => (
                    <TableCell key={meal.type} align="right">
                      {meal.label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {pagedDays.map(([date, dayMeals]) => (
                  <TableRow key={date} className={styles.tableRow}>
                    <TableCell>
                      <span className={styles.date}>
                        <strong>{WEEKDAYS[dayjs(date).day()]}</strong> · {dayjs(date).format("DD/MM/YYYY")}
                      </span>
                    </TableCell>
                    {mealList.map(meal => {
                      const item = dayMeals[meal.type]
                      const tone = !item ? "none" : item.status === "FINALIZED" ? "done" : "draft"
                      return (
                        <TableCell key={meal.type} align="right">
                          <span
                            className={`${styles.mealChip} ${styles[tone]}`}
                            title={
                              !item
                                ? "Không báo"
                                : item.status === "FINALIZED"
                                  ? "Đã gửi bếp"
                                  : "Chưa gửi bếp (bản nháp)"
                            }
                          >
                            {item ? `${item.totalPortions} suất` : "–"}
                          </span>
                        </TableCell>
                      )
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <div className={styles.paginationFooter}>
            <span className={styles.paginationInfo}>
              Trang {currentPage} / {totalPages} · {allDays.length} ngày ({pageSize} ngày/trang)
            </span>
            <div className={styles.paginationActions}>
              <Button
                variant="outlined"
                size="small"
                disabled={currentPage <= 1}
                onClick={() => setPage(prev => Math.max(1, prev - 1))}
              >
                Trước
              </Button>
              <Button
                variant="outlined"
                size="small"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
              >
                Tiếp theo
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

RecentDays.propTypes = {
  items: PropTypes.arrayOf(PropTypes.object).isRequired,
  today: PropTypes.string.isRequired,
  pageSize: PropTypes.number,
  meals: PropTypes.arrayOf(PropTypes.object),
  activeMeals: PropTypes.arrayOf(PropTypes.object),
}
