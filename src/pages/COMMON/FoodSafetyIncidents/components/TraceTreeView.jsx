import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Button, CircularProgress } from "@mui/material"
import { Filter, GitBranch, Maximize, RefreshCw } from "lucide-react"
import FoodSafetyIncidentService, {
  extractApiError,
} from "src/services/FoodSafetyIncidentService"
import {
  collectAllPaths,
  collectTreeMarks,
  filterFlaggedBranches,
  getTreeRoots,
  hasFlaggedNode,
} from "./traceTreeModel"
import { OrgChartCanvas, TraceLegend, useChartViewport, ZoomControls } from "./TraceOrgChart"
import TraceTreeFullscreen from "./TraceTreeFullscreen"
import styles from "../FoodSafetyIncidents.module.scss"

/**
 * Cây truy xuất của hồ sơ sự cố: từ lớp học tới lô nguyên liệu; nhà cung cấp và nguồn cung chỉ có
 * dưới lô được kết luận là nguyên nhân. Đỏ chỉ theo `flagged` của backend.
 */
function TraceTreeView({ incidentId, reloadTick = 0 }) {
  const [treePayload, setTreePayload] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [localReload, setLocalReload] = useState(0)

  const [fullscreenOpen, setFullscreenOpen] = useState(false)
  const [expandedPaths, setExpandedPaths] = useState(() => new Set())
  const [flaggedOnly, setFlaggedOnly] = useState(false)
  const [hoveredEntityKey, setHoveredEntityKey] = useState("")
  const [pinnedEntityKey, setPinnedEntityKey] = useState("")
  const hasAutoFittedRef = useRef(false)

  useEffect(() => {
    if (!incidentId) return undefined
    const controller = new AbortController()
    setLoading(true)
    setError("")
    hasAutoFittedRef.current = false

    FoodSafetyIncidentService.getTraceTree(incidentId, controller.signal)
      .then(data => {
        if (controller.signal.aborted) return
        setTreePayload(data)
        setExpandedPaths(new Set(collectAllPaths(getTreeRoots(data))))
      })
      .catch(err => {
        if (err?.name === "CanceledError" || controller.signal.aborted) return
        setError(extractApiError(err, "Không thể tải cây truy xuất nguồn gốc.").message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [incidentId, reloadTick, localReload])

  const rawRoots = useMemo(() => getTreeRoots(treePayload), [treePayload])
  const marks = useMemo(() => collectTreeMarks(rawRoots), [rawRoots])
  const hasAnyFlagged = useMemo(() => hasFlaggedNode(rawRoots), [rawRoots])

  useEffect(() => {
    if (!hasAnyFlagged) setFlaggedOnly(false)
  }, [hasAnyFlagged])

  const visibleRoots = useMemo(
    () => (flaggedOnly ? filterFlaggedBranches(rawRoots) : rawRoots),
    [rawRoots, flaggedOnly],
  )

  const activeSyncKey = pinnedEntityKey || hoveredEntityKey

  const viewport = useChartViewport({
    measureKey: `${expandedPaths.size}-${visibleRoots.length}-${flaggedOnly}`,
  })
  const { fit, chartSize } = viewport

  // Vừa khung và căn giữa ở lần tải đầu tiên.
  useEffect(() => {
    if (hasAutoFittedRef.current || chartSize.w === 0) return
    hasAutoFittedRef.current = true
    fit()
  }, [chartSize.w, fit])

  const handleTogglePath = useCallback(path => {
    setExpandedPaths(prev => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }, [])

  const handleExpandAll = useCallback(() => {
    setExpandedPaths(new Set(collectAllPaths(rawRoots)))
  }, [rawRoots])

  const handleCollapseAll = useCallback(() => setExpandedPaths(new Set()), [])

  const handleHoverEntity = useCallback((key, leavingKey) => {
    if (key) setHoveredEntityKey(key)
    else setHoveredEntityKey(prev => (prev === leavingKey ? "" : prev))
  }, [])

  const handlePinEntity = useCallback(key => {
    setPinnedEntityKey(prev => (prev === key ? "" : key))
  }, [])

  return (
    <section className={styles.surface} aria-labelledby="trace-tree-heading">
      <div className={styles.sectionHeader}>
        <div className={styles.traceHeadingGroup}>
          <GitBranch size={18} className={styles.traceHeadingIcon} aria-hidden="true" />
          <h2 id="trace-tree-heading" className={styles.sectionTitle}>
            Cây truy xuất nguồn gốc
          </h2>
        </div>
        <Button
          type="button"
          size="small"
          variant="outlined"
          color="primary"
          startIcon={<Maximize size={15} aria-hidden="true" />}
          onClick={() => setFullscreenOpen(true)}
          disabled={rawRoots.length === 0}
        >
          Xem toàn màn hình
        </Button>
      </div>

      <div className={styles.sectionBody}>
        {rawRoots.length > 0 ? (
          <div className={styles.traceToolbar}>
            <div className={styles.traceToolbarGroup}>
              <ZoomControls viewport={viewport} />

              <Button
                type="button"
                size="small"
                variant="outlined"
                color="inherit"
                onClick={handleExpandAll}
              >
                Mở rộng tất cả
              </Button>
              <Button
                type="button"
                size="small"
                variant="outlined"
                color="inherit"
                onClick={handleCollapseAll}
              >
                Thu gọn
              </Button>
              {hasAnyFlagged ? (
                <Button
                  type="button"
                  size="small"
                  variant={flaggedOnly ? "contained" : "outlined"}
                  color={flaggedOnly ? "error" : "inherit"}
                  startIcon={<Filter size={14} aria-hidden="true" />}
                  aria-pressed={flaggedOnly}
                  onClick={() => setFlaggedOnly(prev => !prev)}
                >
                  Chỉ nhánh nguyên nhân
                </Button>
              ) : null}
              {pinnedEntityKey ? (
                <Button
                  type="button"
                  size="small"
                  variant="text"
                  color="primary"
                  onClick={() => setPinnedEntityKey("")}
                >
                  Bỏ ghim
                </Button>
              ) : null}
            </div>

            <TraceLegend marks={marks} />
          </div>
        ) : null}

        {loading && rawRoots.length === 0 ? (
          <div className={styles.stateBox} role="status">
            <CircularProgress size={26} />
            <p className={styles.stateDesc}>Đang dựng cây truy xuất nguồn gốc...</p>
          </div>
        ) : error ? (
          <div className={styles.stateBox} role="alert">
            <p className={styles.stateTitle}>Không tải được cây truy xuất</p>
            <p className={styles.stateDesc}>{error}</p>
            <Button
              type="button"
              variant="outlined"
              size="small"
              startIcon={<RefreshCw size={15} aria-hidden="true" />}
              onClick={() => setLocalReload(prev => prev + 1)}
            >
              Thử lại
            </Button>
          </div>
        ) : visibleRoots.length === 0 ? (
          <div className={styles.stateBox}>
            <p className={styles.stateTitle}>Chưa có dữ liệu truy xuất</p>
          </div>
        ) : (
          <OrgChartCanvas
            roots={visibleRoots}
            viewport={viewport}
            expandedPaths={expandedPaths}
            onTogglePath={handleTogglePath}
            activeSyncKey={activeSyncKey}
            onHoverEntity={handleHoverEntity}
            onPinEntity={handlePinEntity}
            ariaLabel="Sơ đồ cây truy xuất nguồn gốc"
          />
        )}
      </div>

      <TraceTreeFullscreen
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        roots={visibleRoots}
        marks={marks}
        expandedPaths={expandedPaths}
        onTogglePath={handleTogglePath}
        onExpandAll={handleExpandAll}
        onCollapseAll={handleCollapseAll}
        flaggedOnly={flaggedOnly}
        canFilterFlagged={hasAnyFlagged}
        onToggleFlaggedOnly={() => setFlaggedOnly(prev => !prev)}
        activeSyncKey={activeSyncKey}
        onHoverEntity={handleHoverEntity}
        onPinEntity={handlePinEntity}
      />
    </section>
  )
}

TraceTreeView.propTypes = {
  incidentId: PropTypes.string.isRequired,
  reloadTick: PropTypes.number,
}

export default TraceTreeView
