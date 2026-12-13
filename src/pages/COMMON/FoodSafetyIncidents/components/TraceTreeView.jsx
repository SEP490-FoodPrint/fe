import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Button, CircularProgress } from "@mui/material"
import {
  Ban,
  ChevronDown,
  ChevronRight,
  Edit3,
  Filter,
  GitBranch,
  Link2,
  List,
  Lock,
  Maximize2,
  Minus,
  Network,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react"
import notice from "src/components/Notice"
import FoodSafetyIncidentService, {
  CULPRIT_NODE_TYPE,
  extractApiError,
  getCulpritTypeMeta,
  INCIDENT_STATUS,
  TRACE_NODE_TYPE_META,
} from "src/services/FoodSafetyIncidentService"
import styles from "../FoodSafetyIncidents.module.scss"

const CULPRIT_TYPES = new Set([
  CULPRIT_NODE_TYPE.INGREDIENT_LOT,
  CULPRIT_NODE_TYPE.SUPPLIER,
  CULPRIT_NODE_TYPE.SOURCE_FACILITY,
])

const SYNC_HIGHLIGHT_TYPES = new Set(["SUPPLIER", "SOURCE_FACILITY"])

const LINE_NORMAL = "#5b84b8"
const LINE_FLAGGED = "#dc2626"

const MIN_ZOOM = 0.45
const MAX_ZOOM = 1.3
const ZOOM_STEP = 0.15

const TIER_CLASS_MAP = {
  INCIDENT_ROOT: styles.orgTierRoot,
  CLASS: styles.orgTierClass,
  MEAL: styles.orgTierMeal,
  DISH: styles.orgTierDish,
  COOKING_BATCH: styles.orgTierBatch,
  INGREDIENT_LOT: styles.orgTierLot,
  SUPPLIER: styles.orgTierSupplier,
  SOURCE_FACILITY: styles.orgTierSource,
}

function nodeKey(nodeType, id) {
  return `${nodeType}:${id}`
}

function getTreeRoots(data) {
  if (!data) return []
  if (Array.isArray(data)) return data
  if (Array.isArray(data.nodes)) return data.nodes
  if (Array.isArray(data.roots)) return data.roots
  if (Array.isArray(data.tree)) return data.tree
  return []
}

function collectAllPaths(nodes, prefix = "", acc = []) {
  ;(nodes || []).forEach((node, idx) => {
    const path = prefix
      ? `${prefix}/${node.type}-${node.id}-${idx}`
      : `${node.type}-${node.id}-${idx}`
    acc.push(path)
    if (Array.isArray(node.children) && node.children.length > 0) {
      collectAllPaths(node.children, path, acc)
    }
  })
  return acc
}

function countSharedEntities(nodes, counts = new Map()) {
  ;(nodes || []).forEach(node => {
    if (SYNC_HIGHLIGHT_TYPES.has(node.type) && node.id) {
      const key = nodeKey(node.type, node.id)
      counts.set(key, (counts.get(key) || 0) + 1)
    }
    if (Array.isArray(node.children)) {
      countSharedEntities(node.children, counts)
    }
  })
  return counts
}

/**
 * Rút danh sách ứng viên thủ phạm duy nhất (Lô NL, NCC, Nguồn cung) từ cây truy xuất
 * để dùng lại trong modal Ghi kết quả kiểm tra & Chế tài.
 */
export function extractCulpritCandidatesFromTree(nodes) {
  const seen = new Map()
  const walk = (list, currentSupplier = null) => {
    ;(list || []).forEach(node => {
      const supplierCtx =
        node.type === "SUPPLIER"
          ? { id: node.id, name: node.label }
          : currentSupplier
      if (CULPRIT_TYPES.has(node.type) && node.id) {
        const key = nodeKey(node.type, node.id)
        if (!seen.has(key)) {
          seen.set(key, {
            nodeType: node.type,
            targetId: node.id,
            label: node.label || node.id,
            flagged: Boolean(node.flagged),
            suspended: Boolean(node.suspended),
            supplierId:
              node.type === "SOURCE_FACILITY"
                ? supplierCtx?.id || null
                : node.type === "SUPPLIER"
                  ? node.id
                  : null,
            supplierName:
              node.type === "SOURCE_FACILITY"
                ? supplierCtx?.name || null
                : node.type === "SUPPLIER"
                  ? node.label
                  : null,
          })
        }
      }
      if (Array.isArray(node.children) && node.children.length > 0) {
        walk(node.children, supplierCtx)
      }
    })
  }
  walk(nodes)
  return Array.from(seen.values())
}

function computeDraftFlagged(node, selectedKeySet) {
  const selfSelected =
    CULPRIT_TYPES.has(node.type) &&
    selectedKeySet.has(nodeKey(node.type, node.id))
  const childResults = (node.children || []).map(child =>
    computeDraftFlagged(child, selectedKeySet),
  )
  const anyChildFlagged = childResults.some(item => item.flagged)
  return {
    ...node,
    isDirectCulprit: selfSelected,
    flagged: selfSelected || anyChildFlagged,
    children: childResults,
  }
}

function filterFlaggedBranches(nodes) {
  return (nodes || [])
    .filter(node => node.flagged)
    .map(node => ({
      ...node,
      children: filterFlaggedBranches(node.children || []),
    }))
}

function normalizeCulpritToKey(culprit) {
  if (!culprit) return ""
  const nodeType = culprit.nodeType || culprit.type || ""
  const targetId =
    culprit.targetId ||
    culprit.ingredientLotId ||
    culprit.supplierId ||
    culprit.sourceFacilityId ||
    culprit.id ||
    ""
  if (!nodeType || !targetId) return ""
  return nodeKey(nodeType, targetId)
}

function buildCulpritPayloadItem(key) {
  const idx = key.indexOf(":")
  if (idx === -1) return null
  const nodeType = key.slice(0, idx)
  const targetId = key.slice(idx + 1)
  if (!CULPRIT_TYPES.has(nodeType) || !targetId) return null
  return { nodeType, targetId }
}

function computeSiblingConnectorVars(siblings, idx) {
  const node = siblings[idx]
  const n = siblings.length
  const mid = (n - 1) / 2
  const stemColor = node.flagged ? LINE_FLAGGED : LINE_NORMAL

  if (n <= 1) {
    return {
      "--org-stem": stemColor,
      "--org-rail-left": LINE_NORMAL,
      "--org-rail-right": LINE_NORMAL,
    }
  }

  const anyFlaggedStrictlyLeft = siblings.slice(0, idx).some(c => c.flagged)
  const anyFlaggedAtOrLeft = node.flagged || anyFlaggedStrictlyLeft
  const anyFlaggedStrictlyRight = siblings.slice(idx + 1).some(c => c.flagged)
  const anyFlaggedAtOrRight = node.flagged || anyFlaggedStrictlyRight

  const leftRailFlagged =
    (idx <= mid && anyFlaggedStrictlyLeft) ||
    (idx > mid && anyFlaggedAtOrRight)
  const rightRailFlagged =
    (idx < mid && anyFlaggedAtOrLeft) ||
    (idx >= mid && anyFlaggedStrictlyRight)

  return {
    "--org-stem": stemColor,
    "--org-rail-left": leftRailFlagged ? LINE_FLAGGED : LINE_NORMAL,
    "--org-rail-right": rightRailFlagged ? LINE_FLAGGED : LINE_NORMAL,
  }
}

function TraceTreeView({
  incidentId,
  incidentStatus,
  isAuthority,
  culprits = [],
  reloadTick = 0,
  onCulpritsSaved,
}) {
  const [treePayload, setTreePayload] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [localReload, setLocalReload] = useState(0)

  const [viewMode, setViewMode] = useState("chart")
  const [zoom, setZoom] = useState(1)
  const [chartSize, setChartSize] = useState({ w: 0, h: 0 })

  const [expandedPaths, setExpandedPaths] = useState(() => new Set())
  const [flaggedOnly, setFlaggedOnly] = useState(false)
  const [hoveredEntityKey, setHoveredEntityKey] = useState("")
  const [pinnedEntityKey, setPinnedEntityKey] = useState("")

  // Authority culprit edit mode
  const [editMode, setEditMode] = useState(false)
  const [draftSelectedKeys, setDraftSelectedKeys] = useState(() => new Set())
  const [savingCulprits, setSavingCulprits] = useState(false)
  const [saveError, setSaveError] = useState("")

  const viewportRef = useRef(null)
  const chartInnerRef = useRef(null)
  const dragStateRef = useRef({
    dragging: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
  })
  const hasAutoFittedRef = useRef(false)

  const isClosed = incidentStatus === INCIDENT_STATUS.CLOSED
  const isCancelled = incidentStatus === INCIDENT_STATUS.CANCELLED_BY_SCHOOL
  const canEditCulprits = Boolean(isAuthority && !isClosed && !isCancelled)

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
        const roots = getTreeRoots(data)
        setExpandedPaths(new Set(collectAllPaths(roots)))
      })
      .catch(err => {
        if (err?.name === "CanceledError" || controller.signal.aborted) return
        setError(
          extractApiError(err, "Không thể tải cây truy xuất nguồn gốc.").message,
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [incidentId, reloadTick, localReload])

  const rawRoots = useMemo(() => getTreeRoots(treePayload), [treePayload])

  const directCulpritKeys = useMemo(() => {
    const source = Array.isArray(treePayload?.culprits)
      ? treePayload.culprits
      : Array.isArray(culprits)
        ? culprits
        : []
    return new Set(source.map(normalizeCulpritToKey).filter(Boolean))
  }, [treePayload?.culprits, culprits])

  const sharedCounts = useMemo(() => countSharedEntities(rawRoots), [rawRoots])

  const decoratedRoots = useMemo(() => {
    if (editMode) {
      return rawRoots.map(root => computeDraftFlagged(root, draftSelectedKeys))
    }
    const markDirect = nodes =>
      (nodes || []).map(node => ({
        ...node,
        isDirectCulprit:
          CULPRIT_TYPES.has(node.type) &&
          directCulpritKeys.has(nodeKey(node.type, node.id)),
        children: markDirect(node.children || []),
      }))
    return markDirect(rawRoots)
  }, [rawRoots, editMode, draftSelectedKeys, directCulpritKeys])

  const hasAnyFlagged = useMemo(
    () => decoratedRoots.some(node => node.flagged),
    [decoratedRoots],
  )

  const visibleRoots = useMemo(
    () => (flaggedOnly ? filterFlaggedBranches(decoratedRoots) : decoratedRoots),
    [decoratedRoots, flaggedOnly],
  )

  // Khi có nhiều lớp (nhiều root), bọc dưới 1 nút gốc tổng quan để tạo thành 1 cây thống nhất giống sơ đồ tổ chức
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
        flagged: visibleRoots.some(r => r.flagged),
        isVirtualRoot: true,
        children: visibleRoots,
      },
    ]
  }, [visibleRoots, treePayload?.exposedPortionCount])

  const activeSyncKey = pinnedEntityKey || hoveredEntityKey

  // Theo dõi kích thước thật của sơ đồ để tính zoom & thanh cuộn chính xác
  useEffect(() => {
    if (viewMode !== "chart") return undefined
    const el = chartInnerRef.current
    if (!el) return undefined

    const updateSize = () => {
      const w = el.scrollWidth
      const h = el.scrollHeight
      setChartSize(prev => (prev.w === w && prev.h === h ? prev : { w, h }))
    }
    updateSize()

    if (typeof ResizeObserver === "undefined") return undefined
    const observer = new ResizeObserver(updateSize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [viewMode, chartRoots, expandedPaths, editMode])

  const handleFitToView = useCallback(() => {
    const vp = viewportRef.current
    const inner = chartInnerRef.current
    if (!vp || !inner) return
    const naturalW = inner.scrollWidth
    if (!naturalW) return
    const availW = Math.max(vp.clientWidth - 48, 320)
    const nextZoom = Math.max(
      MIN_ZOOM,
      Math.min(1, Number((availW / naturalW).toFixed(2))),
    )
    setZoom(nextZoom)
    requestAnimationFrame(() => {
      if (!viewportRef.current) return
      const targetScroll =
        (viewportRef.current.scrollWidth - viewportRef.current.clientWidth) / 2
      viewportRef.current.scrollLeft = Math.max(0, targetScroll)
    })
  }, [])

  // Tự động vừa khung & căn giữa ở lần tải đầu tiên
  useEffect(() => {
    if (
      viewMode !== "chart" ||
      hasAutoFittedRef.current ||
      chartSize.w === 0 ||
      !viewportRef.current
    ) {
      return
    }
    hasAutoFittedRef.current = true
    handleFitToView()
  }, [viewMode, chartSize.w, handleFitToView])

  const handleTogglePath = path => {
    setExpandedPaths(prev => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const handleExpandAll = () => {
    setExpandedPaths(new Set(collectAllPaths(rawRoots)))
  }

  const handleCollapseAll = () => {
    setExpandedPaths(new Set())
  }

  const handleEnterEditMode = () => {
    setDraftSelectedKeys(new Set(directCulpritKeys))
    setSaveError("")
    setEditMode(true)
    setFlaggedOnly(false)
    handleExpandAll()
  }

  const handleCancelEditMode = () => {
    setEditMode(false)
    setSaveError("")
  }

  const handleToggleCulprit = key => {
    setDraftSelectedKeys(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const handleSaveCulprits = async () => {
    if (savingCulprits) return
    const payload = Array.from(draftSelectedKeys)
      .map(buildCulpritPayloadItem)
      .filter(Boolean)

    setSavingCulprits(true)
    setSaveError("")
    try {
      await FoodSafetyIncidentService.updateCulprits(incidentId, payload)
      notice({
        msg:
          payload.length > 0
            ? `Đã cập nhật ${payload.length} đối tượng thủ phạm trên cây truy xuất`
            : "Đã xóa đánh dấu thủ phạm trên cây truy xuất",
        isSuccess: true,
      })
      setEditMode(false)
      setLocalReload(prev => prev + 1)
      onCulpritsSaved?.()
    } catch (err) {
      const parsed = extractApiError(
        err,
        "Không thể cập nhật danh sách thủ phạm lúc này.",
      )
      setSaveError(parsed.message)
      notice({ msg: parsed.message, isSuccess: false })
    } finally {
      setSavingCulprits(false)
    }
  }

  // Kéo chuột để cuộn vùng sơ đồ
  const handleViewportMouseDown = e => {
    if (e.button !== 0) return
    if (e.target.closest("button, input, label, a")) return
    const vp = viewportRef.current
    if (!vp) return
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: vp.scrollLeft,
      scrollTop: vp.scrollTop,
    }
  }

  const handleViewportMouseMove = e => {
    const drag = dragStateRef.current
    const vp = viewportRef.current
    if (!drag.dragging || !vp) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    vp.scrollLeft = drag.scrollLeft - dx
    vp.scrollTop = drag.scrollTop - dy
  }

  const handleViewportMouseUp = () => {
    dragStateRef.current.dragging = false
  }

  const renderOrgNode = (node, path, siblings = [node], idx = 0, isRoot = false) => {
    const children = Array.isArray(node.children) ? node.children : []
    const hasChildren = children.length > 0
    const isExpanded = node.isVirtualRoot ? true : expandedPaths.has(path)
    const meta = node.isVirtualRoot
      ? { label: "Hồ sơ truy xuất" }
      : TRACE_NODE_TYPE_META[node.type] || { label: node.type }
    const entityKey = nodeKey(node.type, node.id)
    const isSyncTarget = SYNC_HIGHLIGHT_TYPES.has(node.type) && Boolean(node.id)
    const sharedCount = isSyncTarget ? sharedCounts.get(entityKey) || 1 : 1
    const isSynced = isSyncTarget && activeSyncKey === entityKey
    const isCulpritSelectable =
      editMode && CULPRIT_TYPES.has(node.type) && Boolean(node.id)
    const isDraftChecked = draftSelectedKeys.has(entityKey)
    const tierClass = TIER_CLASS_MAP[node.type] || ""

    const connectorVars = isRoot
      ? undefined
      : computeSiblingConnectorVars(siblings, idx)

    return (
      <li
        key={path}
        className={`${styles.orgBranch} ${isRoot ? styles.orgRootBranch : ""}`}
        style={connectorVars}
        role="treeitem"
        aria-expanded={hasChildren ? isExpanded : undefined}
      >
        <div
          className={`${styles.orgNodeBox} ${
            node.isVirtualRoot ? styles.orgNodeBoxVirtual : ""
          } ${node.flagged ? styles.orgNodeBoxFlagged : ""} ${
            isSynced ? styles.orgNodeBoxSynced : ""
          }`}
          onMouseEnter={() => {
            if (isSyncTarget) setHoveredEntityKey(entityKey)
          }}
          onMouseLeave={() => {
            if (isSyncTarget && hoveredEntityKey === entityKey) {
              setHoveredEntityKey("")
            }
          }}
          onClick={e => {
            if (!isSyncTarget) return
            if (e.target.closest("button, input, label")) return
            setPinnedEntityKey(prev => (prev === entityKey ? "" : entityKey))
          }}
          style={{ cursor: isSyncTarget ? "pointer" : "default" }}
        >
          <div
            className={`${styles.orgNodeHeader} ${tierClass} ${
              node.flagged ? styles.orgTierFlagged : ""
            }`}
          >
            <span>{meta.label}</span>
          </div>

          <div className={styles.orgNodeBody}>
            <span className={styles.orgNodeTitle} title={node.label || node.id}>
              {node.label || node.id}
            </span>

            {(typeof node.portionCount === "number" &&
              (node.type === "CLASS" ||
                node.type === "COOKING_BATCH" ||
                node.isVirtualRoot)) ||
            (isSyncTarget && sharedCount > 1) ||
            node.suspended ||
            (!editMode && node.isDirectCulprit) ? (
              <div className={styles.orgNodeMeta}>
                {typeof node.portionCount === "number" &&
                (node.type === "CLASS" ||
                  node.type === "COOKING_BATCH" ||
                  node.isVirtualRoot) ? (
                  <span
                    className={styles.portionPill}
                    title="Số suất ăn đã phân bổ"
                  >
                    {node.portionCount.toLocaleString("vi-VN")} suất
                  </span>
                ) : null}

                {isSyncTarget && sharedCount > 1 ? (
                  <button
                    type="button"
                    className={styles.sharedCountPill}
                    onClick={e => {
                      e.stopPropagation()
                      setPinnedEntityKey(prev =>
                        prev === entityKey ? "" : entityKey,
                      )
                    }}
                    title="Nhấn để giữ sáng đồng bộ tất cả nhánh dùng chung đối tượng này"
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

                {!editMode && node.isDirectCulprit ? (
                  <span className={styles.culpritPill}>
                    <ShieldAlert size={11} aria-hidden="true" />
                    <span>Thủ phạm</span>
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          {isCulpritSelectable ? (
            <div className={styles.orgCulpritBar}>
              <label
                className={styles.culpritCheckboxLabel}
                onClick={e => e.stopPropagation()}
              >
                <input
                  type="checkbox"
                  checked={isDraftChecked}
                  onChange={() => handleToggleCulprit(entityKey)}
                  disabled={savingCulprits}
                />
                <span>Đánh dấu đỏ</span>
              </label>
            </div>
          ) : null}
        </div>

        {hasChildren && !node.isVirtualRoot ? (
          <button
            type="button"
            className={`${styles.orgCollapseBtn} ${
              node.flagged ? styles.orgCollapseBtnFlagged : ""
            }`}
            onClick={e => {
              e.stopPropagation()
              handleTogglePath(path)
            }}
            aria-expanded={isExpanded}
            aria-label={
              isExpanded ? `Thu gọn ${node.label}` : `Mở rộng ${node.label}`
            }
            title={
              isExpanded
                ? "Thu gọn nhánh con"
                : `Mở rộng (${children.length} nhánh con)`
            }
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
            style={{
              "--org-parent-line": node.flagged ? LINE_FLAGGED : LINE_NORMAL,
            }}
            role="group"
          >
            {children.map((child, childIdx) => {
              const childSeg = `${child.type}-${child.id}-${childIdx}`
              const childPath = node.isVirtualRoot
                ? childSeg
                : `${path}/${childSeg}`
              return renderOrgNode(child, childPath, children, childIdx, false)
            })}
          </ul>
        ) : null}
      </li>
    )
  }

  const renderListNode = (node, path) => {
    const children = Array.isArray(node.children) ? node.children : []
    const hasChildren = children.length > 0
    const isExpanded = expandedPaths.has(path)
    const meta = TRACE_NODE_TYPE_META[node.type] || { label: node.type }
    const entityKey = nodeKey(node.type, node.id)
    const isSyncTarget = SYNC_HIGHLIGHT_TYPES.has(node.type) && Boolean(node.id)
    const sharedCount = isSyncTarget ? sharedCounts.get(entityKey) || 1 : 1
    const isSynced = isSyncTarget && activeSyncKey === entityKey
    const isCulpritSelectable =
      editMode && CULPRIT_TYPES.has(node.type) && Boolean(node.id)
    const isDraftChecked = draftSelectedKeys.has(entityKey)

    return (
      <div key={path} className={styles.traceNodeWrap}>
        <div
          className={`${styles.traceNodeCard} ${
            node.flagged ? styles.traceNodeFlagged : ""
          } ${isSynced ? styles.traceNodeSynced : ""}`}
          onMouseEnter={() => {
            if (isSyncTarget) setHoveredEntityKey(entityKey)
          }}
          onMouseLeave={() => {
            if (isSyncTarget && hoveredEntityKey === entityKey) {
              setHoveredEntityKey("")
            }
          }}
          onClick={e => {
            if (!isSyncTarget) return
            if (e.target.closest("button, input, label")) return
            setPinnedEntityKey(prev => (prev === entityKey ? "" : entityKey))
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
                aria-label={
                  isExpanded ? `Thu gọn ${node.label}` : `Mở rộng ${node.label}`
                }
              >
                {isExpanded ? (
                  <ChevronDown size={15} />
                ) : (
                  <ChevronRight size={15} />
                )}
              </button>
            ) : (
              <span className={styles.traceLeafSpacer} aria-hidden="true">
                ·
              </span>
            )}

            <span
              className={`${styles.traceTypeTag} ${
                node.flagged ? styles.traceTypeTagFlagged : ""
              }`}
            >
              {meta.label}
            </span>

            <span className={styles.traceNodeLabel}>
              {node.label || node.id}
            </span>
          </div>

          <div className={styles.traceNodeRight}>
            {typeof node.portionCount === "number" &&
            (node.type === "CLASS" || node.type === "COOKING_BATCH") ? (
              <span
                className={styles.portionPill}
                title="Số suất ăn đã phân bổ theo mẻ nấu"
              >
                {node.portionCount.toLocaleString("vi-VN")} suất
              </span>
            ) : null}

            {isSyncTarget && sharedCount > 1 ? (
              <button
                type="button"
                className={styles.sharedCountPill}
                onClick={() =>
                  setPinnedEntityKey(prev =>
                    prev === entityKey ? "" : entityKey,
                  )
                }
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

            {!editMode && node.isDirectCulprit ? (
              <span className={styles.culpritPill}>
                <ShieldAlert size={12} aria-hidden="true" />
                <span>Thủ phạm</span>
              </span>
            ) : null}

            {isCulpritSelectable ? (
              <label className={styles.culpritCheckboxLabel}>
                <input
                  type="checkbox"
                  checked={isDraftChecked}
                  onChange={() => handleToggleCulprit(entityKey)}
                  disabled={savingCulprits}
                />
                <span>Đánh dấu đỏ</span>
              </label>
            ) : null}
          </div>
        </div>

        {hasChildren && isExpanded ? (
          <div
            className={`${styles.traceChildren} ${
              node.flagged ? styles.traceChildrenFlagged : ""
            }`}
          >
            {children.map((child, idx) =>
              renderListNode(child, `${path}/${child.type}-${child.id}-${idx}`),
            )}
          </div>
        ) : null}
      </div>
    )
  }

  const scaledOuterStyle =
    chartSize.w > 0 && chartSize.h > 0
      ? {
          width: Math.ceil(chartSize.w * zoom),
          height: Math.ceil(chartSize.h * zoom),
        }
      : undefined

  const scaledInnerStyle =
    chartSize.w > 0 && chartSize.h > 0
      ? {
          position: "absolute",
          top: 0,
          left: 0,
          transform: `scale(${zoom})`,
        }
      : { transform: `scale(${zoom})` }

  return (
    <section className={styles.surface} aria-labelledby="trace-tree-heading">
      <div className={styles.sectionHeader}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <GitBranch size={18} color="#0a8066" aria-hidden="true" />
          <h2 id="trace-tree-heading" className={styles.sectionTitle}>
            Cây truy xuất nguồn gốc 7 tầng
          </h2>
          {treePayload?.snapshotVersion != null ? (
            <span className={styles.codeChip}>
              Snapshot v{treePayload.snapshotVersion}
            </span>
          ) : null}
          {isClosed ? (
            <span className={styles.nextActorTag}>
              <Lock size={12} aria-hidden="true" />
              <span>Đã khóa đánh dấu thủ phạm</span>
            </span>
          ) : null}
        </div>

        <div className={styles.traceToolbarGroup}>
          {canEditCulprits && !editMode ? (
            <Button
              type="button"
              size="small"
              variant="outlined"
              color="error"
              startIcon={<Edit3 size={15} />}
              onClick={handleEnterEditMode}
              disabled={loading || rawRoots.length === 0}
            >
              Chỉnh sửa thủ phạm ({directCulpritKeys.size})
            </Button>
          ) : null}

          {editMode ? (
            <>
              <Button
                type="button"
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<X size={15} />}
                onClick={handleCancelEditMode}
                disabled={savingCulprits}
              >
                Hủy
              </Button>
              <Button
                type="button"
                size="small"
                variant="contained"
                color="error"
                startIcon={<Save size={15} />}
                onClick={handleSaveCulprits}
                disabled={savingCulprits}
              >
                {savingCulprits
                  ? "Đang lưu..."
                  : `Lưu thủ phạm (${draftSelectedKeys.size})`}
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <div className={styles.sectionBody}>
        {saveError ? (
          <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{saveError}</span>
          </div>
        ) : null}

        {editMode ? (
          <div className={`${styles.banner} ${styles.bannerWarning}`}>
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              <strong>Chế độ đánh dấu thủ phạm:</strong> Tích chọn các nút thuộc 3 loại{" "}
              <strong>Lô nguyên liệu</strong>, <strong>Nhà cung cấp</strong>, hoặc{" "}
              <strong>Nguồn cung</strong>. Đường nối nút cha sẽ tự động tô đỏ để đối chiếu và làm căn cứ ra quyết định chế tài.
            </span>
          </div>
        ) : null}

        {/* Toolbar & Legend */}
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

              {viewMode === "chart" ? (
                <div
                  className={styles.zoomControls}
                  role="group"
                  aria-label="Thu phóng sơ đồ"
                >
                  <button
                    type="button"
                    className={styles.zoomBtn}
                    onClick={() =>
                      setZoom(z =>
                        Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))),
                      )
                    }
                    disabled={zoom <= MIN_ZOOM}
                    title="Thu nhỏ"
                    aria-label="Thu nhỏ sơ đồ"
                  >
                    <ZoomOut size={14} />
                  </button>
                  <span className={styles.zoomValue}>
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    className={styles.zoomBtn}
                    onClick={() =>
                      setZoom(z =>
                        Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))),
                      )
                    }
                    disabled={zoom >= MAX_ZOOM}
                    title="Phóng to"
                    aria-label="Phóng to sơ đồ"
                  >
                    <ZoomIn size={14} />
                  </button>
                  <button
                    type="button"
                    className={styles.zoomBtn}
                    onClick={handleFitToView}
                    title="Thu phóng vừa khung hiển thị"
                  >
                    <Maximize2 size={13} aria-hidden="true" />
                    <span>Vừa khung</span>
                  </button>
                </div>
              ) : null}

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
                startIcon={<Filter size={14} />}
                disabled={!hasAnyFlagged || editMode}
                onClick={() => setFlaggedOnly(prev => !prev)}
              >
                {flaggedOnly ? "Đang lọc nhánh đỏ" : "Chỉ nhánh đánh dấu đỏ"}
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
                <span>Nhánh có thủ phạm</span>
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

        {/* Summary chips of marked culprits */}
        {!editMode && directCulpritKeys.size > 0 ? (
          <div className={styles.chipList} aria-label="Đối tượng thủ phạm đã đánh dấu">
            {Array.from(directCulpritKeys).map(key => {
              const parsed = buildCulpritPayloadItem(key)
              if (!parsed) return null
              const candidate = extractCulpritCandidatesFromTree(rawRoots).find(
                c =>
                  c.nodeType === parsed.nodeType &&
                  c.targetId === parsed.targetId,
              )
              const typeMeta = getCulpritTypeMeta(parsed.nodeType)
              return (
                <span
                  key={key}
                  className={`${styles.badge} ${styles.toneDanger}`}
                >
                  <span>{typeMeta.shortLabel}:</span>
                  <span>{candidate?.label || parsed.targetId.slice(0, 8)}</span>
                </span>
              )
            })}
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
              startIcon={<RefreshCw size={15} />}
              onClick={() => setLocalReload(prev => prev + 1)}
            >
              Thử lại
            </Button>
          </div>
        ) : visibleRoots.length === 0 ? (
          <div className={styles.stateBox}>
            <p className={styles.stateTitle}>
              {flaggedOnly
                ? "Chưa có nhánh nào được đánh dấu đỏ"
                : "Chưa có dữ liệu cây truy xuất cho hồ sơ này"}
            </p>
            <p className={styles.stateDesc}>
              {flaggedOnly
                ? "Tắt bộ lọc để xem toàn bộ 7 tầng truy xuất."
                : "Cây truy xuất được dựng tự động từ snapshot của các bữa nghi ngờ đã chọn lúc tạo phiếu."}
            </p>
          </div>
        ) : viewMode === "chart" ? (
          <div>
            <div
              ref={viewportRef}
              className={styles.orgViewport}
              onMouseDown={handleViewportMouseDown}
              onMouseMove={handleViewportMouseMove}
              onMouseUp={handleViewportMouseUp}
              onMouseLeave={handleViewportMouseUp}
              role="tree"
              aria-label="Sơ đồ cây truy xuất 7 tầng"
            >
              <div className={styles.orgScaleOuter} style={scaledOuterStyle}>
                <div
                  ref={chartInnerRef}
                  className={styles.orgScaleInner}
                  style={scaledInnerStyle}
                >
                  <ul className={styles.orgTreeList}>
                    {chartRoots.map((root, idx) =>
                      renderOrgNode(
                        root,
                        `${root.type}-${root.id}-${idx}`,
                        chartRoots,
                        idx,
                        true,
                      ),
                    )}
                  </ul>
                </div>
              </div>
            </div>
            <div className={styles.orgViewportHint}>
              <span>
                Kéo chuột trên nền sơ đồ để di chuyển · Nhấn nút <strong>− / +</strong> dưới mỗi thẻ để thu gọn hoặc mở rộng nhánh con.
              </span>
              <span>
                7 tầng: Lớp học → Bữa ăn → Món ăn → Mẻ nấu → Lô nguyên liệu → Nhà cung cấp → Nguồn cung
              </span>
            </div>
          </div>
        ) : (
          <div
            className={styles.traceTreeContainer}
            role="tree"
            aria-label="Cây truy xuất 7 tầng dạng danh sách"
          >
            {visibleRoots.map((root, idx) =>
              renderListNode(root, `${root.type}-${root.id}-${idx}`),
            )}
          </div>
        )}
      </div>
    </section>
  )
}

TraceTreeView.propTypes = {
  incidentId: PropTypes.string.isRequired,
  incidentStatus: PropTypes.string,
  isAuthority: PropTypes.bool,
  culprits: PropTypes.array,
  reloadTick: PropTypes.number,
  onCulpritsSaved: PropTypes.func,
}

export default TraceTreeView
