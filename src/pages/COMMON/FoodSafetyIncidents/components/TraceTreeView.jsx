import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Button, CircularProgress, Tab, Tabs } from "@mui/material"
import { GitBranch, Maximize, RefreshCw } from "lucide-react"
import FoodSafetyIncidentService, {
  extractApiError,
} from "src/services/FoodSafetyIncidentService"
import {
  collectAllPaths,
  collectTreeMarks,
  getTraceEmptyText,
  getTraceTabs,
  getTreeRoots,
  TRACE_TAB,
} from "./traceTreeModel"
import { OrgChartCanvas, TraceLegend, useChartViewport, ZoomControls } from "./TraceOrgChart"
import TraceTreeFullscreen from "./TraceTreeFullscreen"
import styles from "../FoodSafetyIncidents.module.scss"

const NO_PATHS = new Set()

/**
 * Cây truy xuất của hồ sơ sự cố. Chưa có kết quả: một cây từ lớp học tới lô nguyên liệu. Có kết quả:
 * hai tab gốc mẫu lưu, lớp liên đới và lô vi phạm. Chỉ gắn component này khi người xem được phép xem dữ liệu truy xuất.
 */
function TraceTreeView({ incidentId, reloadTick = 0 }) {
  const [treePayload, setTreePayload] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [localReload, setLocalReload] = useState(0)

  const [fullscreenOpen, setFullscreenOpen] = useState(false)
  const [selectedTab, setSelectedTab] = useState(TRACE_TAB.CLASSES)
  const [expandedByTab, setExpandedByTab] = useState({})
  const [hoveredEntityKey, setHoveredEntityKey] = useState("")
  const [pinnedEntityKey, setPinnedEntityKey] = useState("")
  const fittedTabRef = useRef("")

  useEffect(() => {
    if (!incidentId) return undefined
    const controller = new AbortController()
    setLoading(true)
    setError("")
    fittedTabRef.current = ""

    FoodSafetyIncidentService.getTraceTree(incidentId, controller.signal)
      .then(data => {
        if (controller.signal.aborted) return
        setTreePayload(data)
        setExpandedByTab(
          Object.fromEntries(
            Object.values(TRACE_TAB).map(tab => [
              tab,
              new Set(collectAllPaths(getTreeRoots(data, tab))),
            ]),
          ),
        )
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

  const tabs = getTraceTabs(treePayload)
  const activeTab = tabs.length > 0 ? selectedTab : TRACE_TAB.INVESTIGATION
  const activeLabel = tabs.find(tab => tab.value === activeTab)?.label
  const roots = useMemo(() => getTreeRoots(treePayload, activeTab), [treePayload, activeTab])
  const marks = useMemo(() => collectTreeMarks(roots), [roots])
  const expandedPaths = expandedByTab[activeTab] || NO_PATHS
  const emptyText = getTraceEmptyText(treePayload)

  const activeSyncKey = pinnedEntityKey || hoveredEntityKey

  const viewport = useChartViewport({
    fitHeight: true,
    measureKey: `${activeTab}-${expandedPaths.size}-${roots.length}`,
  })
  const { fit, chartSize } = viewport

  // Vừa khung và căn giữa khi tải xong hoặc đổi tab: hai cây có kích thước khác nhau.
  useEffect(() => {
    if (fittedTabRef.current === activeTab || chartSize.w === 0) return
    fittedTabRef.current = activeTab
    fit()
  }, [activeTab, chartSize.w, fit])

  const setExpandedPaths = useCallback(
    update =>
      setExpandedByTab(prev => ({ ...prev, [activeTab]: update(prev[activeTab] || NO_PATHS) })),
    [activeTab],
  )

  const handleTogglePath = useCallback(
    path => {
      setExpandedPaths(prev => {
        const next = new Set(prev)
        if (next.has(path)) next.delete(path)
        else next.add(path)
        return next
      })
    },
    [setExpandedPaths],
  )

  const handleExpandAll = useCallback(() => {
    setExpandedPaths(() => new Set(collectAllPaths(roots)))
  }, [setExpandedPaths, roots])

  const handleCollapseAll = useCallback(() => setExpandedPaths(() => new Set()), [setExpandedPaths])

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
          disabled={!treePayload}
        >
          Xem toàn màn hình
        </Button>
      </div>

      {activeLabel ? (
        <Tabs
          value={activeTab}
          onChange={(_, next) => setSelectedTab(next)}
          className={styles.traceTabs}
          aria-label="Loại cây truy xuất"
        >
          {tabs.map(tab => (
            <Tab
              key={tab.value}
              value={tab.value}
              label={tab.label}
              id={`trace-tab-${tab.value}`}
              aria-controls="trace-tabpanel"
            />
          ))}
        </Tabs>
      ) : null}

      <div
        className={styles.sectionBody}
        role={activeLabel ? "tabpanel" : undefined}
        id="trace-tabpanel"
        aria-labelledby={activeLabel ? `trace-tab-${activeTab}` : undefined}
      >
        {roots.length > 0 ? (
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

        {loading && !treePayload ? (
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
        ) : roots.length === 0 ? (
          <div className={styles.stateBox}>
            <p className={styles.stateTitle}>{emptyText}</p>
          </div>
        ) : (
          <OrgChartCanvas
            roots={roots}
            viewport={viewport}
            expandedPaths={expandedPaths}
            onTogglePath={handleTogglePath}
            activeSyncKey={activeSyncKey}
            onHoverEntity={handleHoverEntity}
            onPinEntity={handlePinEntity}
            ariaLabel={activeLabel ? `Sơ đồ cây truy xuất: ${activeLabel}` : "Sơ đồ cây truy xuất nguồn gốc"}
          />
        )}
      </div>

      <TraceTreeFullscreen
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setSelectedTab}
        roots={roots}
        emptyText={emptyText}
        marks={marks}
        expandedPaths={expandedPaths}
        onTogglePath={handleTogglePath}
        onExpandAll={handleExpandAll}
        onCollapseAll={handleCollapseAll}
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
