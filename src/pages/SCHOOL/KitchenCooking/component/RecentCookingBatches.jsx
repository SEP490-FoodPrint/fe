import React, { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { Button, Card, Skeleton, Typography } from "@mui/material"
import { ArrowRight } from "lucide-react"
import ROUTER from "src/router/ROUTER"
import KitchenService from "src/services/KitchenService"
import useSchoolMeals from "src/hooks/useSchoolMeals"
import { adaptCookingBatch } from "src/services/KitchenService/adapter"
import styles from "./RecentCookingBatches.module.scss"

function RecentCookingBatches() {
  const { meals } = useSchoolMeals()
  const [state, setState] = useState({ loading: true, error: false, items: [] })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setState({ loading: true, error: false, items: [] })

    KitchenService.getBatches(
      { limit: 5 },
      { signal: controller.signal, forceRefresh: attempt > 0 },
    )
      .then(res => {
        if (active)
          setState({
            loading: false,
            error: false,
            items: (res.items || []).map(item => adaptCookingBatch(item, meals)),
          })
      })
      .catch(() => {
        if (active) setState({ loading: false, error: true, items: [] })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [attempt, meals])

  const { loading, error, items } = state

  return (
    <Card component="section" className={styles.tableCard}>
      <div className={styles.cardHeader}>
        <Typography component="h2" className={styles.tableTitle}>
          Lô chế biến gần đây
        </Typography>
        <Link
          to={ROUTER.SCHOOL_KITCHEN_BATCHES}
          className={styles.viewAllBtn}
          aria-label="Xem tất cả lô chế biến"
        >
          <span>Tất cả</span>
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>

      {loading ? (
        <div className={styles.list}>
          <Skeleton variant="rounded" height={56} />
          <Skeleton variant="rounded" height={56} />
          <Skeleton variant="rounded" height={56} />
        </div>
      ) : error ? (
        <div className={styles.stateBox} role="alert">
          <span>Chưa tải được lô chế biến.</span>
          <Button
            variant="outlined"
            onClick={() => setAttempt(value => value + 1)}
          >
            Thử lại
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className={styles.stateBox}>Chưa có lô chế biến.</div>
      ) : (
        <ul className={styles.list}>
          {items.map(row => (
            <li key={row.id}>
              <Link
                to={ROUTER.SCHOOL_KITCHEN_BATCH_DETAIL.replace(":id", row.id)}
                className={styles.row}
              >
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>{row.dishName}</span>
                  <span className={styles.meta}>
                    {row.portion} • {row.mealLabel}{" "}
                    {row.dateLabel.replace(/[/][0-9]{4}$/, "")}
                  </span>
                </span>
                <span
                  className={`${styles.statusBadge} ${
                    styles[`status_${row.statusType}`] || styles.status_muted
                  }`}
                >
                  {row.statusLabel}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export default RecentCookingBatches
