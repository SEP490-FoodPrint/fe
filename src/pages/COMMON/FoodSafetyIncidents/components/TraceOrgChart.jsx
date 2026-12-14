import React, { useCallback, useEffect, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Ban, ChefHat, Link2, Maximize2, Minus, Plus, ZoomIn, ZoomOut } from "lucide-react"
import { TRACE_NODE_TYPE_META } from "src/services/FoodSafetyIncidentService"
import {
  clampZoom,
  computeSiblingConnectorVars,
  LINE_FLAGGED,
  LINE_NORMAL,
  MAX_ZOOM,
  mealNodeView,
  MIN_ZOOM,
  nodeKey,
  nodeSegment,
  nodeTitle,
  sampleNodeView,
  SYNC_HIGHLIGHT_TYPES,
  ZOOM_STEP,
} from "./traceTreeModel"
import styles from "../FoodSafetyIncidents.module.scss"

const TIER_CLASS_MAP = {
  INCIDENT_ROOT: styles.orgTierRoot,
  CLASS: styles.orgTierClass,
  MEAL: styles.orgTierMeal,
  DISH: styles.orgTierDish,
  COOKING_BATCH: styles.orgTierBatch,
  RETAINED_SAMPLE: styles.orgTierSample,
  INGREDIENT_LOT: styles.orgTierLot,
  SUPPLIER: styles.orgTierSupplier,
  SOURCE_FACILITY: styles.orgTierSource,
}

const TONE_CLASS = {
  success: styles.statusTextSuccess,
  danger: styles.statusTextDanger,
  warning: styles.statusTextWarning,
  info: styles.statusTextInfo,
  muted: styles.statusTextMuted,
}

const PAN_STEP = 80

/** Mô tả dài (vấn đề của mẫu, lỗi bếp): rút gọn 3 dòng, có nút mở rộng dùng được bằng bàn phím/cảm ứng. */
export function NodeNote({ text, label }) {
  const [expanded, setExpanded] = useState(false)
  if (!text) return null
  const long = text.length > 90
  return (
    <div className={styles.nodeNote}>
      <span className={styles.nodeNoteLabel}>{label}</span>
      <span className={`${styles.nodeNoteText} ${expanded || !long ? "" : styles.nodeNoteClamp}`}>
        {text}
      </span>
      {long ? (
        <button
          type="button"
          className={styles.nodeNoteToggle}
          aria-expanded={expanded}
          onClick={event => {
            event.stopPropagation()
            setExpanded(prev => !prev)
          }}
        >
          {expanded ? "Thu gọn" : "Xem đủ"}
        </button>
      ) : null}
    </div>
  )
}

NodeNote.propTypes = { text: PropTypes.string, label: PropTypes.string.isRequired }

function StatusText({ tone, children }) {
  return (
    <span className={`${styles.statusText} ${TONE_CLASS[tone] || styles.statusTextMuted}`}>
      <span className={styles.statusDot} aria-hidden="true" />
      <span>{children}</span>
    </span>
  )
}

StatusText.propTypes = { tone: PropTypes.string, children: PropTypes.node }

/** Nhãn chữ trạng thái của nút mẫu lưu và lỗi bếp ở nút bữa (dùng ở sơ đồ và danh sách). */
export function NodeStatusDetails({ node }) {
  if (node.type === "RETAINED_SAMPLE") {
    const view = sampleNodeView(node)
    return (
      <div className={styles.nodeDetails}>
        <div className={styles.nodeStatusRow}>
          {view.hasRetainedSample ? (
            <StatusText tone={view.sampleTone}>{view.sampleLabel}</StatusText>
          ) : null}
          {view.assessmentLabel ? (
            <StatusText tone={view.assessmentTone}>{view.assessmentLabel}</StatusText>
          ) : null}
        </div>
        <NodeNote text={view.description} label="Mô tả vấn đề:" />
      </div>
    )
  }
  if (node.type === "MEAL") {
    const view = mealNodeView(node)
    if (!view.kitchenFault) return null
    return (
      <div className={styles.nodeDetails}>
        <span className={styles.kitchenFaultPill}>
          <ChefHat size={11} aria-hidden="true" />
          <span>{view.label}</span>
        </span>
        <NodeNote text={view.description} label="Mô tả:" />
      </div>
    )
  }
  return null
}

NodeStatusDetails.propTypes = { node: PropTypes.object.isRequired }

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
}

/**
 * Khung xem sơ đồ: thu phóng quanh điểm neo, kéo nền bằng chuột (chạm dùng cuộn gốc),
 * phím mũi tên để di chuyển, +/− để thu phóng, 0 để vừa khung; Ctrl + cuộn để thu phóng khi bật `wheelZoom`.
 */
export function useChartViewport({ active = true, fitHeight = false, maxFitZoom = 1, wheelZoom = false, measureKey }) {
  // Callback ref + state: trong Dialog (portal) nút DOM có thể gắn sau lần chạy effect đầu,
  // nên effect đo kích thước và nghe Ctrl + cuộn phải chạy lại khi nút xuất hiện.
  const viewportRef = useRef(null)
  const innerRef = useRef(null)
  const [viewportNode, setViewportNode] = useState(null)
  const [innerNode, setInnerNode] = useState(null)
  const setViewportRef = useCallback(node => {
    viewportRef.current = node
    setViewportNode(node)
  }, [])
  const setInnerRef = useCallback(node => {
    innerRef.current = node
    setInnerNode(node)
  }, [])
  const dragRef = useRef({ dragging: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 })
  const zoomRef = useRef(1)
  const [zoom, setZoomState] = useState(1)
  const [chartSize, setChartSize] = useState({ w: 0, h: 0 })

  // Giữ điểm đang nhìn (giữa khung hoặc vị trí con trỏ) cố định khi đổi mức thu phóng.
  const zoomTo = useCallback((value, anchor) => {
    const vp = viewportRef.current
    const prev = zoomRef.current
    const next = clampZoom(value)
    if (next === prev) return
    zoomRef.current = next
    setZoomState(next)
    if (!vp) return
    const ax = anchor?.x ?? vp.clientWidth / 2
    const ay = anchor?.y ?? vp.clientHeight / 2
    const ratio = next / prev
    const targetLeft = (vp.scrollLeft + ax) * ratio - ax
    const targetTop = (vp.scrollTop + ay) * ratio - ay
    requestAnimationFrame(() => {
      if (!viewportRef.current) return
      viewportRef.current.scrollLeft = Math.max(0, targetLeft)
      viewportRef.current.scrollTop = Math.max(0, targetTop)
    })
  }, [])

  const zoomIn = useCallback(() => zoomTo(zoomRef.current + ZOOM_STEP), [zoomTo])
  const zoomOut = useCallback(() => zoomTo(zoomRef.current - ZOOM_STEP), [zoomTo])

  const fit = useCallback(() => {
    const vp = viewportRef.current
    const inner = innerRef.current
    if (!vp || !inner) return
    const naturalW = inner.scrollWidth
    const naturalH = inner.scrollHeight
    if (!naturalW) return
    const availW = Math.max(vp.clientWidth - 48, 240)
    const availH = Math.max(vp.clientHeight - 64, 200)
    const byWidth = availW / naturalW
    const byHeight = fitHeight && naturalH ? availH / naturalH : byWidth
    const next = clampZoom(Math.min(maxFitZoom, byWidth, byHeight))
    zoomRef.current = next
    setZoomState(next)
    requestAnimationFrame(() => {
      const el = viewportRef.current
      if (!el) return
      el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2)
      el.scrollTop = 0
    })
  }, [fitHeight, maxFitZoom])

  // Theo dõi kích thước thật (chưa phóng) của sơ đồ để tính khung chứa và thanh cuộn.
  useEffect(() => {
    if (!active) return undefined
    const el = innerNode
    if (!el) return undefined
    const update = () => {
      const w = el.scrollWidth
      const h = el.scrollHeight
      setChartSize(prev => (prev.w === w && prev.h === h ? prev : { w, h }))
    }
    update()
    if (typeof ResizeObserver === "undefined") return undefined
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [active, measureKey, innerNode])

  // Ctrl/⌘ + cuộn để thu phóng (listener không passive để chặn trình duyệt tự phóng trang).
  useEffect(() => {
    if (!active || !wheelZoom) return undefined
    const vp = viewportNode
    if (!vp) return undefined
    const onWheel = event => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const rect = vp.getBoundingClientRect()
      const factor = event.deltaY < 0 ? 1 + ZOOM_STEP : 1 - ZOOM_STEP
      zoomTo(zoomRef.current * factor, { x: event.clientX - rect.left, y: event.clientY - rect.top })
    }
    vp.addEventListener("wheel", onWheel, { passive: false })
    return () => vp.removeEventListener("wheel", onWheel)
  }, [active, wheelZoom, zoomTo, viewportNode])

  const onPointerDown = event => {
    if (event.pointerType !== "mouse" || event.button !== 0) return
    if (event.target.closest("button, input, label, a")) return
    const vp = viewportRef.current
    if (!vp) return
    dragRef.current = {
      dragging: true,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: vp.scrollLeft,
      scrollTop: vp.scrollTop,
    }
  }

  const onPointerMove = event => {
    const drag = dragRef.current
    const vp = viewportRef.current
    if (!drag.dragging || !vp) return
    vp.scrollLeft = drag.scrollLeft - (event.clientX - drag.startX)
    vp.scrollTop = drag.scrollTop - (event.clientY - drag.startY)
  }

  // Không dùng pointer capture để click vào thẻ NCC/nguồn (ghim sáng đồng bộ) vẫn tới đúng thẻ.
  const onPointerUp = () => {
    dragRef.current.dragging = false
  }

  const onKeyDown = event => {
    if (event.target !== viewportRef.current) return
    const vp = viewportRef.current
    const behavior = prefersReducedMotion() ? "auto" : "smooth"
    const moves = {
      ArrowLeft: [-PAN_STEP, 0],
      ArrowRight: [PAN_STEP, 0],
      ArrowUp: [0, -PAN_STEP],
      ArrowDown: [0, PAN_STEP],
    }
    if (moves[event.key]) {
      event.preventDefault()
      const [dx, dy] = moves[event.key]
      vp.scrollBy({ left: dx, top: dy, behavior })
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault()
      zoomIn()
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault()
      zoomOut()
    } else if (event.key === "0") {
      event.preventDefault()
      fit()
    }
  }

  const hasSize = chartSize.w > 0 && chartSize.h > 0
  return {
    viewportRef: setViewportRef,
    innerRef: setInnerRef,
    zoom,
    zoomIn,
    zoomOut,
    zoomTo,
    fit,
    chartSize,
    outerStyle: hasSize
      ? { width: Math.ceil(chartSize.w * zoom), height: Math.ceil(chartSize.h * zoom) }
      : undefined,
    innerStyle: hasSize
      ? { position: "absolute", top: 0, left: 0, transform: `scale(${zoom})` }
      : { transform: `scale(${zoom})` },
    viewportHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerLeave: onPointerUp,
      onPointerCancel: onPointerUp,
      onKeyDown,
    },
  }
}

/** Sơ đồ cây từ trên xuống: nút cha nối nút con; đỏ chỉ ở nút/đường có `flagged`. */
export function OrgChartCanvas({
  roots,
  viewport,
  expandedPaths,
  onTogglePath,
  sharedCounts,
  activeSyncKey,
  onHoverEntity,
  onPinEntity,
  ariaLabel,
  className = "",
}) {
  const renderNode = (node, path, siblings, idx, isRoot) => {
    const children = Array.isArray(node.children) ? node.children : []
    const hasChildren = children.length > 0
    const isExpanded = node.isVirtualRoot ? true : expandedPaths.has(path)
    const flagged = node.flagged === true
    const meta = node.isVirtualRoot
      ? { label: "Hồ sơ truy xuất" }
      : TRACE_NODE_TYPE_META[node.type] || { label: node.type }
    const entityKey = nodeKey(node.type, node.id)
    const isSyncTarget = SYNC_HIGHLIGHT_TYPES.has(node.type) && Boolean(node.id)
    const sharedCount = isSyncTarget ? sharedCounts.get(entityKey) || 1 : 1
    const isSynced = isSyncTarget && activeSyncKey === entityKey
    const noSample = node.type === "RETAINED_SAMPLE" && !sampleNodeView(node).hasRetainedSample
    const title = nodeTitle(node)
    const showPortion =
      typeof node.portionCount === "number" &&
      (node.type === "CLASS" || node.type === "COOKING_BATCH" || node.isVirtualRoot)

    return (
      <li
        key={path}
        className={`${styles.orgBranch} ${isRoot ? styles.orgRootBranch : ""}`}
        style={isRoot ? undefined : computeSiblingConnectorVars(siblings, idx)}
        role="treeitem"
        aria-expanded={hasChildren ? isExpanded : undefined}
        aria-label={`${meta.label}: ${title}${flagged ? " (nhánh có vấn đề)" : ""}`}
      >
        <div
          className={[
            styles.orgNodeBox,
            node.isVirtualRoot ? styles.orgNodeBoxVirtual : "",
            noSample ? styles.orgNodeBoxNoSample : "",
            flagged ? styles.orgNodeBoxFlagged : "",
            isSynced ? styles.orgNodeBoxSynced : "",
          ].join(" ")}
          onMouseEnter={() => isSyncTarget && onHoverEntity(entityKey)}
          onMouseLeave={() => isSyncTarget && onHoverEntity("", entityKey)}
          onClick={event => {
            if (!isSyncTarget || event.target.closest("button, input, label")) return
            onPinEntity(entityKey)
          }}
          style={{ cursor: isSyncTarget ? "pointer" : "default" }}
        >
          <div
            className={[
              styles.orgNodeHeader,
              TIER_CLASS_MAP[node.type] || "",
              noSample ? styles.orgTierNoSample : "",
              flagged ? styles.orgTierFlagged : "",
            ].join(" ")}
          >
            <span>{meta.label}</span>
          </div>

          <div className={styles.orgNodeBody}>
            <span className={styles.orgNodeTitle} title={title}>
              {title}
            </span>

            <NodeStatusDetails node={node} />

            {showPortion || (isSyncTarget && sharedCount > 1) || node.suspended ? (
              <div className={styles.orgNodeMeta}>
                {showPortion ? (
                  <span className={styles.portionPill} title="Số suất ăn đã phân bổ">
                    {node.portionCount.toLocaleString("vi-VN")} suất
                  </span>
                ) : null}
                {isSyncTarget && sharedCount > 1 ? (
                  <button
                    type="button"
                    className={styles.sharedCountPill}
                    onClick={event => {
                      event.stopPropagation()
                      onPinEntity(entityKey)
                    }}
                    aria-label={`Làm sáng ${sharedCount} nhánh dùng chung ${title}`}
                  >
                    <Link2 size={11} aria-hidden="true" />
                    <span>{sharedCount} nhánh</span>
                  </button>
                ) : null}
                {node.suspended ? (
                  <span className={styles.suspendedBadge}>
                    <Ban size={11} aria-hidden="true" />
                    <span>Đình chỉ</span>
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {hasChildren && !node.isVirtualRoot ? (
          <button
            type="button"
            className={`${styles.orgCollapseBtn} ${flagged ? styles.orgCollapseBtnFlagged : ""}`}
            onClick={event => {
              event.stopPropagation()
              onTogglePath(path)
            }}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? `Thu gọn ${title}` : `Mở rộng ${title} (${children.length} nhánh con)`}
            title={isExpanded ? "Thu gọn nhánh con" : `Mở rộng (${children.length} nhánh con)`}
          >
            {isExpanded ? (
              <Minus size={11} aria-hidden="true" />
            ) : (
              <>
                <Plus size={11} aria-hidden="true" />
                <span>{children.length}</span>
              </>
            )}
          </button>
        ) : null}

        {hasChildren && isExpanded ? (
          <ul
            className={styles.orgChildren}
            style={{ "--org-parent-line": flagged ? LINE_FLAGGED : LINE_NORMAL }}
            role="group"
          >
            {children.map((child, childIdx) => {
              const segment = nodeSegment(child, childIdx)
              const childPath = node.isVirtualRoot ? segment : `${path}/${segment}`
              return renderNode(child, childPath, children, childIdx, false)
            })}
          </ul>
        ) : null}
      </li>
    )
  }

  return (
    <div
      ref={viewport.viewportRef}
      className={`${styles.orgViewport} ${className}`}
      role="region"
      aria-label={`${ariaLabel}. Dùng phím mũi tên để di chuyển, phím cộng hoặc trừ để thu phóng.`}
      tabIndex={0}
      {...viewport.viewportHandlers}
    >
      <div className={styles.orgScaleOuter} style={viewport.outerStyle}>
        <div ref={viewport.innerRef} className={styles.orgScaleInner} style={viewport.innerStyle}>
          <ul className={styles.orgTreeList} role="tree" aria-label={ariaLabel}>
            {roots.map((root, idx) => renderNode(root, nodeSegment(root, idx), roots, idx, true))}
          </ul>
        </div>
      </div>
    </div>
  )
}

OrgChartCanvas.propTypes = {
  roots: PropTypes.array.isRequired,
  viewport: PropTypes.object.isRequired,
  expandedPaths: PropTypes.instanceOf(Set).isRequired,
  onTogglePath: PropTypes.func.isRequired,
  sharedCounts: PropTypes.instanceOf(Map).isRequired,
  activeSyncKey: PropTypes.string,
  onHoverEntity: PropTypes.func.isRequired,
  onPinEntity: PropTypes.func.isRequired,
  ariaLabel: PropTypes.string.isRequired,
  className: PropTypes.string,
}

/** Cụm nút thu phóng dùng chung cho khung trong trang và chế độ toàn màn hình. */
export function ZoomControls({ viewport, fitLabel = "Vừa khung" }) {
  return (
    <div className={styles.zoomControls} role="group" aria-label="Thu phóng sơ đồ">
      <button
        type="button"
        className={styles.zoomBtn}
        onClick={viewport.zoomOut}
        disabled={viewport.zoom <= MIN_ZOOM}
        aria-label="Thu nhỏ sơ đồ"
        title="Thu nhỏ"
      >
        <ZoomOut size={14} aria-hidden="true" />
      </button>
      <span className={styles.zoomValue} aria-live="polite">
        {Math.round(viewport.zoom * 100)}%
      </span>
      <button
        type="button"
        className={styles.zoomBtn}
        onClick={viewport.zoomIn}
        disabled={viewport.zoom >= MAX_ZOOM}
        aria-label="Phóng to sơ đồ"
        title="Phóng to"
      >
        <ZoomIn size={14} aria-hidden="true" />
      </button>
      <button type="button" className={styles.zoomBtn} onClick={viewport.fit} title="Thu phóng vừa khung hiển thị">
        <Maximize2 size={13} aria-hidden="true" />
        <span>{fitLabel}</span>
      </button>
    </div>
  )
}

ZoomControls.propTypes = {
  viewport: PropTypes.object.isRequired,
  fitLabel: PropTypes.string,
}
