import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import { Button } from "@mui/material"
import {
  ContentCopyOutlined,
  GppBadOutlined,
  ReplayOutlined,
  VerifiedUserOutlined,
  WarningAmberOutlined,
} from "@mui/icons-material"
import notice from "src/components/Notice"
import FoodSafetyIncidentService, {
  extractApiError,
  formatDateTimeVi,
  getCompletenessMeta,
  MISSING_REASON_LABELS,
} from "src/services/FoodSafetyIncidentService"
import IncidentStatusBadge from "./IncidentStatusBadge"
import styles from "../FoodSafetyIncidents.module.scss"

function formatMissingReason(item) {
  if (!item) return ""
  if (typeof item === "string") {
    return MISSING_REASON_LABELS[item] || item
  }
  const base = MISSING_REASON_LABELS[item.code] || item.code || "Thiếu dữ liệu"
  const details = []
  if (item.mealAllocationId) details.push(`Suất ăn: ${item.mealAllocationId.slice(0, 8)}`)
  if (item.cookingBatchId) details.push(`Mẻ nấu: ${item.cookingBatchId.slice(0, 8)}`)
  if (item.dishName) details.push(`Món: ${item.dishName}`)
  else if (item.cookingBatchDishId) {
    details.push(`Món trong mẻ: ${item.cookingBatchDishId.slice(0, 8)}`)
  }
  return details.length > 0 ? `${base} (${details.join(" · ")})` : base
}

function truncateHash(hash) {
  if (!hash || typeof hash !== "string") return "—"
  if (hash.length <= 20) return hash
  return `${hash.slice(0, 12)}…${hash.slice(-8)}`
}

function TraceSnapshotSection({ incidentId, traceSnapshots, traceCompleteness }) {
  const sortedSnapshots = useMemo(
    () =>
      [...(traceSnapshots || [])].sort(
        (a, b) => Number(b.version || 0) - Number(a.version || 0),
      ),
    [traceSnapshots],
  )

  const [selectedVersion, setSelectedVersion] = useState(
    () => sortedSnapshots[0]?.version ?? null,
  )
  const [snapshotCache, setSnapshotCache] = useState({})
  const [loadingVersion, setLoadingVersion] = useState(null)
  const [snapshotError, setSnapshotError] = useState("")

  useEffect(() => {
    const latest = sortedSnapshots[0]?.version ?? null
    if (latest !== null) {
      setSelectedVersion(prev => {
        const stillExists = sortedSnapshots.some(s => s.version === prev)
        return stillExists ? prev : latest
      })
    } else {
      setSelectedVersion(null)
    }
  }, [sortedSnapshots])

  const loadVersion = (version, force = false) => {
    if (version == null || !incidentId) return undefined
    if (!force && snapshotCache[version]) return undefined

    const controller = new AbortController()
    setLoadingVersion(version)
    setSnapshotError("")

    FoodSafetyIncidentService.getTraceSnapshot(
      incidentId,
      version,
      controller.signal,
    )
      .then(data => {
        if (controller.signal.aborted) return
        setSnapshotCache(prev => ({ ...prev, [version]: data }))
      })
      .catch(error => {
        if (error?.name === "CanceledError" || controller.signal.aborted) return
        setSnapshotError(
          extractApiError(error, "Không tải được dữ liệu truy xuất.")
            .message,
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingVersion(null)
        }
      })

    return () => controller.abort()
  }

  useEffect(() => {
    if (selectedVersion == null) return undefined
    return loadVersion(selectedVersion)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incidentId, selectedVersion])

  const activeSummary = useMemo(
    () => sortedSnapshots.find(s => s.version === selectedVersion) || null,
    [sortedSnapshots, selectedVersion],
  )
  const activeDetail =
    selectedVersion != null ? snapshotCache[selectedVersion] || null : null

  const completenessMeta = getCompletenessMeta(
    activeDetail?.completeness || activeSummary?.completeness || traceCompleteness,
  )

  const handleCopyHash = async hash => {
    if (!hash) return
    try {
      await navigator.clipboard.writeText(hash)
      notice({ msg: "Đã sao chép mã đối chiếu", isSuccess: true })
    } catch {
      notice({ msg: "Không sao chép được.", isSuccess: false })
    }
  }

  // v2.1 (E16): danh sách lô/NCC đầy đủ không hiện ở đây nữa; phần "Truy xuất thực phẩm"
  // hiện theo kết quả kiểm tra, cây truy xuất vẫn hiện toàn bộ. Khối này chỉ giữ thông tin đối chiếu.
  const exposedPortionCount = activeDetail?.payload?.potentialExposedPortionCount

  if (sortedSnapshots.length === 0) {
    return (
      <section className={styles.surface}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Bản lưu dữ liệu truy xuất</h2>
          {traceCompleteness ? (
            <IncidentStatusBadge
              label={completenessMeta.label}
              tone={completenessMeta.tone}
            />
          ) : null}
        </div>
        <div className={styles.sectionBody}>
          <span className={styles.mutedText}>Chưa có bản lưu dữ liệu truy xuất.</span>
        </div>
      </section>
    )
  }

  const missingReasons =
    activeDetail?.missingReasons ?? activeSummary?.missingReasons ?? []
  const payloadHash = activeDetail?.payloadHash || activeSummary?.payloadHash

  return (
    <section className={styles.surface}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>Bản lưu dữ liệu truy xuất</h2>
        <div className={styles.versionPills}>
          {sortedSnapshots.map(snap => (
            <button
              key={snap.id || snap.version}
              type="button"
              className={`${styles.versionPill} ${
                selectedVersion === snap.version ? styles.versionPillActive : ""
              }`}
              onClick={() => setSelectedVersion(snap.version)}
            >
              <span>v{snap.version}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.sectionBody}>
        <div className={styles.snapshotMetaBar}>
          <div className={styles.hashGroup}>
            <IncidentStatusBadge
              label={completenessMeta.label}
              tone={completenessMeta.tone}
            />
            {activeDetail ? (
              activeDetail.hashMatches === false ? (
                <IncidentStatusBadge
                  label="Dữ liệu bị thay đổi"
                  tone="danger"
                />
              ) : (
                <span
                  className={`${styles.badge} ${styles.toneSuccess}`}
                  title="Mã băm SHA-256 khớp với bản đã lưu"
                >
                  <VerifiedUserOutlined sx={{ fontSize: 15 }} />
                  <span>Dữ liệu nguyên vẹn</span>
                </span>
              )
            ) : null}
            {typeof exposedPortionCount === "number" ? (
              <span className={styles.codeChip}>
                Suất có nguy cơ: {exposedPortionCount.toLocaleString("vi-VN")}
              </span>
            ) : null}
          </div>

          <div className={styles.hashGroup}>
            <span className={styles.mutedText}>
              Tạo lúc{" "}
              <span className={styles.tabularNum}>
                {formatDateTimeVi(
                  activeDetail?.createdAt || activeSummary?.createdAt,
                )}
              </span>
            </span>
            {payloadHash ? (
              <Button
                type="button"
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<ContentCopyOutlined sx={{ fontSize: 14 }} />}
                onClick={() => handleCopyHash(payloadHash)}
                sx={{
                  borderColor: "#cfdcd5",
                  fontFamily: "ui-monospace, monospace",
                  fontSize: 12,
                  height: 30,
                }}
                title={payloadHash}
              >
                {truncateHash(payloadHash)}
              </Button>
            ) : null}
          </div>
        </div>

        {activeDetail?.hashMatches === false ? (
          <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
            <GppBadOutlined fontSize="small" sx={{ mt: "1px", flexShrink: 0 }} />
            <span>Dữ liệu truy xuất không khớp bản đã lưu. Kiểm tra lại trước khi kết luận.</span>
          </div>
        ) : null}

        {Array.isArray(missingReasons) && missingReasons.length > 0 ? (
          <div className={`${styles.banner} ${styles.bannerWarning}`}>
            <WarningAmberOutlined
              fontSize="small"
              sx={{ mt: "1px", flexShrink: 0 }}
            />
            <div>
              <strong>Thiếu dữ liệu:</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {missingReasons.map((reason, idx) => (
                  <li key={idx}>{formatMissingReason(reason)}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        {loadingVersion === selectedVersion && !activeDetail ? (
          <div className={styles.skeletonStack} style={{ padding: 0 }} role="status" aria-label="Đang tải bản lưu">
            <div className={styles.skeletonRow}>
              <div className={styles.skeletonBar} />
              <div className={styles.skeletonBar} />
              <div className={styles.skeletonBar} />
            </div>
          </div>
        ) : snapshotError ? (
          <div className={styles.stateBox} style={{ padding: "24px 12px" }} role="alert">
            <p className={styles.stateDesc}>{snapshotError}</p>
            <Button
              type="button"
              size="small"
              variant="outlined"
              startIcon={<ReplayOutlined />}
              onClick={() => loadVersion(selectedVersion, true)}
            >
              Tải lại
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  )
}

TraceSnapshotSection.propTypes = {
  incidentId: PropTypes.string.isRequired,
  traceSnapshots: PropTypes.array,
  traceCompleteness: PropTypes.string,
}

export default TraceSnapshotSection
