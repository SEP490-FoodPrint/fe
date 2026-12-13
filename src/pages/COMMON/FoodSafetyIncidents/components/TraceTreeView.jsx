import React, { useEffect, useMemo, useState } from "react"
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
  Lock,
  RefreshCw,
  Save,
  ShieldAlert,
  X,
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
    const path = prefix ? `${prefix}/${node.type}-${node.id}-${idx}` : `${node.type}-${node.id}-${idx}`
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
            supplierId: node.type === "SOURCE_FACILITY" ? supplierCtx?.id || null : node.type === "SUPPLIER" ? node.id : null,
            supplierName: node.type === "SOURCE_FACILITY" ? supplierCtx?.name || null : node.type === "SUPPLIER" ? node.label : null,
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
    CULPRIT_TYPES.has(node.type) && selectedKeySet.has(nodeKey(node.type, node.id))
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

  const [expandedPaths, setExpandedPaths] = useState(() => new Set())
  const [flaggedOnly, setFlaggedOnly] = useState(false)
  const [hoveredEntityKey, setHoveredEntityKey] = useState("")
  const [pinnedEntityKey, setPinnedEntityKey] = useState("")

  // Authority culprit edit mode
  const [editMode, setEditMode] = useState(false)
  const [draftSelectedKeys, setDraftSelectedKeys] = useState(() => new Set())
  const [savingCulprits, setSavingCulprits] = useState(false)
  const [saveError, setSaveError] = useState("")

  const isClosed = incidentStatus === INCIDENT_STATUS.CLOSED
  const isCancelled = incidentStatus === INCIDENT_STATUS.CANCELLED_BY_SCHOOL
  const canEditCulprits = Boolean(isAuthority && !isClosed && !isCancelled)

  useEffect(() => {
    if (!incidentId) return undefined
    const controller = new AbortController()
    setLoading(true)
    setError("")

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

  const activeSyncKey = pinnedEntityKey || hoveredEntityKey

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

  const renderNode = (node, path) => {
    const children = Array.isArray(node.children) ? node.children : []
    const hasChildren = children.length > 0
    const isExpanded = expandedPaths.has(path)
    const meta = TRACE_NODE_TYPE_META[node.type] || { label: node.type }
    const entityKey = nodeKey(node.type, node.id)
    const isSyncTarget = SYNC_HIGHLIGHT_TYPES.has(node.type) && Boolean(node.id)
    const sharedCount = isSyncTarget ? sharedCounts.get(entityKey) || 1 : 1
    const isSynced = isSyncTarget && activeSyncKey === entityKey
    const isCulpritSelectable = editMode && CULPRIT_TYPES.has(node.type) && Boolean(node.id)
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
                aria-label={isExpanded ? `Thu gọn ${node.label}` : `Mở rộng ${node.label}`}
              >
                {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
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

            <span className={styles.traceNodeLabel}>{node.label || node.id}</span>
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
                  setPinnedEntityKey(prev => (prev === entityKey ? "" : entityKey))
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
              renderNode(child, `${path}/${child.type}-${child.id}-${idx}`),
            )}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <section className={styles.surface} aria-labelledby="trace-tree-heading">
      <div className={styles.sectionHeader}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <GitBranch size={18} color="#0a8066" aria-hidden="true" />
          <h2 id="trace-tree-heading" className={styles.sectionTitle}>
            Cây truy xuất nguồn gốc 7 tầng
          </h2>
          {treePayload?.snapshotVersion != null ? (
            <span className={styles.codeChip}>Snapshot v{treePayload.snapshotVersion}</span>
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
              <strong>Nguồn cung</strong>. Đường dẫn nút cha sẽ tự động tô đỏ để đối chiếu và làm căn cứ ra quyết định chế tài.
            </span>
          </div>
        ) : null}

        {/* Toolbar & Legend */}
        {rawRoots.length > 0 ? (
          <div className={styles.traceToolbar}>
            <div className={styles.traceToolbarGroup}>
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
                c => c.nodeType === parsed.nodeType && c.targetId === parsed.targetId,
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
        ) : (
          <div className={styles.traceTreeContainer} role="tree" aria-label="Cây truy xuất 7 tầng">
            {visibleRoots.map((root, idx) =>
              renderNode(root, `${root.type}-${root.id}-${idx}`),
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
