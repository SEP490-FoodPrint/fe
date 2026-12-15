import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Button, CircularProgress } from "@mui/material"
import {
  Ban,
  ChevronDown,
  ChevronRight,
  Filter,
  GitBranch,
  Link2,
  List,
  Maximize,
  Network,
  RefreshCw,
} from "lucide-react"
import FoodSafetyIncidentService, {
  extractApiError,
  TRACE_NODE_TYPE_META,
} from "src/services/FoodSafetyIncidentService"
import {
  collectAllPaths,
  countSharedEntities,
  filterFlaggedBranches,
  getTreeRoots,
  hasFlaggedNode,
  nodeKey,
  nodeSegment,
  nodeTitle,
  sampleNodeView,
  SYNC_HIGHLIGHT_TYPES,
  TRACE_TIERS_TEXT,
} from "./traceTreeModel"
import { NodeStatusDetails, OrgChartCanvas, useChartViewport, ZoomControls } from "./TraceOrgChart"
import TraceTreeFullscreen from "./TraceTreeFullscreen"
import styles from "../FoodSafetyIncidents.module.scss"

/**
 * Cây truy xuất của hồ sơ sự cố. v2.1: thêm tầng Mẫu lưu (E10), nhãn chữ trạng thái mẫu và xác nhận,
 * lỗi bếp ở nút Bữa ăn (E12); đỏ chỉ theo `flagged` của backend (E11); bỏ chế độ đánh dấu thủ phạm;
 * có chế độ xem toàn màn hình (E20).
 */
function TraceTreeView({ incidentId, reloadTick = 0 }) {
  const [treePayload, setTreePayload] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [localReload, setLocalReload] = useState(0)

  const [viewMode, setViewMode] = useState("chart")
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
  const sharedCounts = useMemo(() => countSharedEntities(rawRoots), [rawRoots])
  const hasAnyFlagged = useMemo(() => hasFlaggedNode(rawRoots), [rawRoots])

  useEffect(() => {
    if (!hasAnyFlagged) setFlaggedOnly(false)
  }, [hasAnyFlagged])

  const visibleRoots = useMemo(
    () => (flaggedOnly ? filterFlaggedBranches(rawRoots) : rawRoots),
    [rawRoots, flaggedOnly],
  )

  // Nhiều lớp → gom dưới một nút gốc ảo để sơ đồ là một cây thống nhất.
  const chartRoots = useMemo(() => {
    if (visibleRoots.length <= 1) return visibleRoots
    const totalPortions =
      typeof treePayload?.exposedPortionCount === "number"
        ? treePayload.exposedPortionCount
        : visibleRoots.reduce(
            (sum, r) => sum + (typeof r.portionCount === "number" ? r.portionCount : 0),
            0,
          )
    return [
      {
        id: "root",
        type: "INCIDENT_ROOT",
        label: `Truy xuất nguồn gốc (${visibleRoots.length} lớp)`,
        portionCount: totalPortions > 0 ? totalPortions : undefined,
        flagged: visibleRoots.some(r => r.flagged === true),
        isVirtualRoot: true,
        children: visibleRoots,
      },
    ]
  }, [visibleRoots, treePayload?.exposedPortionCount])

  const activeSyncKey = pinnedEntityKey || hoveredEntityKey

  const viewport = useChartViewport({
    active: viewMode === "chart",
    measureKey: `${viewMode}-${expandedPaths.size}-${chartRoots.length}-${flaggedOnly}`,
  })
  const { fit, chartSize } = viewport

  // Vừa khung và căn giữa ở lần tải đầu tiên.
  useEffect(() => {
    if (viewMode !== "chart" || hasAutoFittedRef.current || chartSize.w === 0) return
    hasAutoFittedRef.current = true
    fit()
  }, [viewMode, chartSize.w, fit])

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

  const renderListNode = (node, path) => {
    const children = Array.isArray(node.children) ? node.children : []
    const hasChildren = children.length > 0
    const isExpanded = expandedPaths.has(path)
    const flagged = node.flagged === true
    const meta = TRACE_NODE_TYPE_META[node.type] || { label: node.type }
    const entityKey = nodeKey(node.type, node.id)
    const isSyncTarget = SYNC_HIGHLIGHT_TYPES.has(node.type) && Boolean(node.id)
    const sharedCount = isSyncTarget ? sharedCounts.get(entityKey) || 1 : 1
    const isSynced = isSyncTarget && activeSyncKey === entityKey
    const noSample = node.type === "RETAINED_SAMPLE" && !sampleNodeView(node).hasRetainedSample
    const title = nodeTitle(node)
    const hasDetails = node.type === "RETAINED_SAMPLE" || node.type === "MEAL"

    return (
      <div
        key={path}
        className={styles.traceNodeWrap}
        role="treeitem"
        aria-expanded={hasChildren ? isExpanded : undefined}
      >
        <div
          className={[
            styles.traceNodeCard,
            noSample ? styles.traceNodeNoSample : "",
            flagged ? styles.traceNodeFlagged : "",
            isSynced ? styles.traceNodeSynced : "",
          ].join(" ")}
          onMouseEnter={() => isSyncTarget && handleHoverEntity(entityKey)}
          onMouseLeave={() => isSyncTarget && handleHoverEntity("", entityKey)}
          onClick={event => {
            if (!isSyncTarget || event.target.closest("button, input, label")) return
            handlePinEntity(entityKey)
          }}
          style={{ cursor: isSyncTarget ? "pointer" : "default" }}
        >
          <div className={styles.traceNodeLeft}>
            {hasChildren ? (
              <button
                type="button"
                className={styles.traceToggleBtn}
                onClick={() => handleTogglePath(path)}
                aria-expanded={isExpanded}
                aria-label={isExpanded ? `Thu gọn ${title}` : `Mở rộng ${title}`}
              >
                {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </button>
            ) : (
              <span className={styles.traceLeafSpacer} aria-hidden="true">
                ·
              </span>
            )}
            <span
              className={`${styles.traceTypeTag} ${flagged ? styles.traceTypeTagFlagged : ""}`}
            >
              {meta.label}
            </span>
            <span className={styles.traceNodeLabel}>{title}</span>
          </div>

          <div className={styles.traceNodeRight}>
            {typeof node.portionCount === "number" &&
            (node.type === "CLASS" || node.type === "COOKING_BATCH") ? (
              <span className={styles.portionPill} title="Số suất ăn đã phân bổ theo mẻ nấu">
                {node.portionCount.toLocaleString("vi-VN")} suất
              </span>
            ) : null}
            {isSyncTarget && sharedCount > 1 ? (
              <button
                type="button"
                className={styles.sharedCountPill}
                onClick={() => handlePinEntity(entityKey)}
                title="Nhấn để giữ sáng đồng bộ tất cả nhánh dùng chung đối tượng này"
              >
                <Link2 size={12} aria-hidden="true" />
                <span>{sharedCount} nhánh</span>
              </button>
            ) : null}
            {node.suspended ? (
              <span className={styles.suspendedBadge}>
                <Ban size={12} aria-hidden="true" />
                <span>Đang bị đình chỉ</span>
              </span>
            ) : null}
          </div>

          {hasDetails ? (
            <div className={styles.traceNodeDetails}>
              <NodeStatusDetails node={node} />
            </div>
          ) : null}
        </div>

        {hasChildren && isExpanded ? (
          <div
            className={`${styles.traceChildren} ${flagged ? styles.traceChildrenFlagged : ""}`}
            role="group"
          >
            {children.map((child, idx) =>
              renderListNode(child, `${path}/${nodeSegment(child, idx)}`),
            )}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <section className={styles.surface} aria-labelledby="trace-tree-heading">
      <div className={styles.sectionHeader}>
        <div className={styles.traceHeadingGroup}>
          <GitBranch size={18} className={styles.traceHeadingIcon} aria-hidden="true" />
          <h2 id="trace-tree-heading" className={styles.sectionTitle}>
            Cây truy xuất nguồn gốc
          </h2>
          {treePayload?.snapshotVersion != null ? (
            <span className={styles.codeChip}>Snapshot v{treePayload.snapshotVersion}</span>
          ) : null}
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
              <div
                className={styles.viewToggleGroup}
                role="group"
                aria-label="Chế độ hiển thị cây truy xuất"
              >
                <button
                  type="button"
                  className={`${styles.viewToggleBtn} ${
                    viewMode === "chart" ? styles.viewToggleBtnActive : ""
                  }`}
                  onClick={() => setViewMode("chart")}
                  aria-pressed={viewMode === "chart"}
                >
                  <Network size={14} aria-hidden="true" />
                  <span>Sơ đồ cây</span>
                </button>
                <button
                  type="button"
                  className={`${styles.viewToggleBtn} ${
                    viewMode === "list" ? styles.viewToggleBtnActive : ""
                  }`}
                  onClick={() => setViewMode("list")}
                  aria-pressed={viewMode === "list"}
                >
                  <List size={14} aria-hidden="true" />
                  <span>Danh sách</span>
                </button>
              </div>

              {viewMode === "chart" ? <ZoomControls viewport={viewport} /> : null}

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
              <Button
                type="button"
                size="small"
                variant={flaggedOnly ? "contained" : "outlined"}
                color={flaggedOnly ? "error" : "inherit"}
                startIcon={<Filter size={14} aria-hidden="true" />}
                disabled={!hasAnyFlagged}
                aria-pressed={flaggedOnly}
                onClick={() => setFlaggedOnly(prev => !prev)}
              >
                Chỉ nhánh có vấn đề
              </Button>
              {pinnedEntityKey ? (
                <Button
                  type="button"
                  size="small"
                  variant="text"
                  color="primary"
                  onClick={() => setPinnedEntityKey("")}
                >
                  Bỏ ghim highlight
                </Button>
              ) : null}
            </div>

            <div className={styles.traceLegend}>
              <span className={styles.legendItem}>
                <span className={styles.legendSwatchFlagged} aria-hidden="true" />
                <span>Nhánh dẫn tới lô có vấn đề hoặc lỗi bếp</span>
              </span>
              <span className={styles.legendItem}>
                <span className={styles.legendSwatchNoSample} aria-hidden="true" />
                <span>Không có mẫu lưu</span>
              </span>
              <span className={styles.legendItem}>
                <span className={styles.legendSwatchLinked} aria-hidden="true" />
                <span>Hover/Click NCC hoặc Nguồn để sáng đồng bộ</span>
              </span>
              <span className={styles.legendItem}>
                <span className={styles.legendSwatchSuspended} aria-hidden="true" />
                <span>Đang bị đình chỉ</span>
              </span>
            </div>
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
            <p className={styles.stateTitle}>
              {flaggedOnly
                ? "Chưa có nhánh nào có vấn đề"
                : "Chưa có dữ liệu cây truy xuất cho hồ sơ này"}
            </p>
            <p className={styles.stateDesc}>
              {flaggedOnly
                ? "Tắt bộ lọc để xem toàn bộ các tầng truy xuất."
                : "Cây truy xuất được dựng tự động từ snapshot của các bữa nghi ngờ đã chọn lúc tạo phiếu."}
            </p>
          </div>
        ) : viewMode === "chart" ? (
          <div>
            <OrgChartCanvas
              roots={chartRoots}
              viewport={viewport}
              expandedPaths={expandedPaths}
              onTogglePath={handleTogglePath}
              sharedCounts={sharedCounts}
              activeSyncKey={activeSyncKey}
              onHoverEntity={handleHoverEntity}
              onPinEntity={handlePinEntity}
              ariaLabel="Sơ đồ cây truy xuất nguồn gốc"
            />
            <div className={styles.orgViewportHint}>
              <span>
                Kéo nền sơ đồ hoặc dùng phím mũi tên để di chuyển · Nút <strong>− / +</strong>{" "}
                dưới mỗi thẻ để thu gọn hoặc mở rộng nhánh con.
              </span>
              <span>{TRACE_TIERS_TEXT}</span>
            </div>
          </div>
        ) : (
          <div
            className={styles.traceTreeContainer}
            role="tree"
            aria-label="Cây truy xuất dạng danh sách"
          >
            {visibleRoots.map((root, idx) => renderListNode(root, nodeSegment(root, idx)))}
          </div>
        )}
      </div>

      <TraceTreeFullscreen
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        roots={chartRoots}
        snapshotVersion={treePayload?.snapshotVersion ?? null}
        expandedPaths={expandedPaths}
        onTogglePath={handleTogglePath}
        onExpandAll={handleExpandAll}
        onCollapseAll={handleCollapseAll}
        flaggedOnly={flaggedOnly}
        canFilterFlagged={hasAnyFlagged}
        onToggleFlaggedOnly={() => setFlaggedOnly(prev => !prev)}
        sharedCounts={sharedCounts}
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
