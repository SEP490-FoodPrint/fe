/**
 * Hàm thuần cho cây truy xuất (TraceTreeView + chế độ toàn màn hình).
 * v2.1 (E10–E12, E14): thêm tầng RETAINED_SAMPLE giữa COOKING_BATCH và INGREDIENT_LOT;
 * màu đỏ chỉ theo `flagged` do backend tính theo đường đi.
 */

export const TRACE_TIERS_TEXT =
  "Lớp học → Bữa ăn → Món ăn → Mẻ nấu → Mẫu lưu → Lô nguyên liệu → Nhà cung cấp → Nguồn cung"

export const CULPRIT_TYPES = new Set(["INGREDIENT_LOT", "SUPPLIER", "SOURCE_FACILITY"])
export const SYNC_HIGHLIGHT_TYPES = new Set(["SUPPLIER", "SOURCE_FACILITY"])

export const LINE_NORMAL = "#5b84b8"
export const LINE_FLAGGED = "#dc2626"

export const MIN_ZOOM = 0.3
export const MAX_ZOOM = 2
export const ZOOM_STEP = 0.15

export function clampZoom(value) {
  const num = Number(value)
  if (Number.isNaN(num)) return 1
  const bounded = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, num))
  return Number(bounded.toFixed(2))
}

export function nodeKey(nodeType, id) {
  return `${nodeType}:${id}`
}

export function getTreeRoots(data) {
  if (!data) return []
  if (Array.isArray(data)) return data
  if (Array.isArray(data.nodes)) return data.nodes
  if (Array.isArray(data.roots)) return data.roots
  if (Array.isArray(data.tree)) return data.tree
  return []
}

export function nodeSegment(node, idx) {
  return `${node.type}-${node.id}-${idx}`
}

export function collectAllPaths(nodes, prefix = "", acc = []) {
  ;(nodes || []).forEach((node, idx) => {
    const path = prefix ? `${prefix}/${nodeSegment(node, idx)}` : nodeSegment(node, idx)
    acc.push(path)
    if (Array.isArray(node.children) && node.children.length > 0) {
      collectAllPaths(node.children, path, acc)
    }
  })
  return acc
}

export function countSharedEntities(nodes, counts = new Map()) {
  ;(nodes || []).forEach(node => {
    if (SYNC_HIGHLIGHT_TYPES.has(node.type) && node.id) {
      const key = nodeKey(node.type, node.id)
      counts.set(key, (counts.get(key) || 0) + 1)
    }
    if (Array.isArray(node.children)) countSharedEntities(node.children, counts)
  })
  return counts
}

export function filterFlaggedBranches(nodes) {
  return (nodes || [])
    .filter(node => node.flagged === true)
    .map(node => ({ ...node, children: filterFlaggedBranches(node.children || []) }))
}

export function hasFlaggedNode(nodes) {
  return (nodes || []).some(node => node.flagged === true || hasFlaggedNode(node.children))
}

/**
 * Danh sách đối tượng duy nhất (Lô NL, NCC, Nguồn cung) trên cây, để hộp thoại chế tài
 * lấy tên hiển thị và NCC của nguồn cung.
 */
export function extractCulpritCandidatesFromTree(nodes) {
  const seen = new Map()
  const walk = (list, currentSupplier = null) => {
    ;(list || []).forEach(node => {
      const supplierCtx =
        node.type === "SUPPLIER" ? { id: node.id, name: node.label } : currentSupplier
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

/** Màu đường nối giữa các nút anh em: chỉ đỏ trên đoạn dẫn tới nút `flagged`. */
export function computeSiblingConnectorVars(siblings, idx) {
  const node = siblings[idx]
  const n = siblings.length
  const mid = (n - 1) / 2
  const isFlagged = item => item?.flagged === true
  const stemColor = isFlagged(node) ? LINE_FLAGGED : LINE_NORMAL

  if (n <= 1) {
    return {
      "--org-stem": stemColor,
      "--org-rail-left": LINE_NORMAL,
      "--org-rail-right": LINE_NORMAL,
    }
  }

  const anyFlaggedStrictlyLeft = siblings.slice(0, idx).some(isFlagged)
  const anyFlaggedAtOrLeft = isFlagged(node) || anyFlaggedStrictlyLeft
  const anyFlaggedStrictlyRight = siblings.slice(idx + 1).some(isFlagged)
  const anyFlaggedAtOrRight = isFlagged(node) || anyFlaggedStrictlyRight

  const leftRailFlagged =
    (idx <= mid && anyFlaggedStrictlyLeft) || (idx > mid && anyFlaggedAtOrRight)
  const rightRailFlagged =
    (idx < mid && anyFlaggedAtOrLeft) || (idx >= mid && anyFlaggedStrictlyRight)

  return {
    "--org-stem": stemColor,
    "--org-rail-left": leftRailFlagged ? LINE_FLAGGED : LINE_NORMAL,
    "--org-rail-right": rightRailFlagged ? LINE_FLAGGED : LINE_NORMAL,
  }
}

function pick(node, field) {
  if (node && node[field] !== undefined) return node[field]
  if (node?.meta && typeof node.meta === "object") return node.meta[field]
  return undefined
}

const RETAINED_SAMPLE_LABELS = {
  STORED: "Đã lưu mẫu",
  DISPOSED: "Mẫu đã hủy",
}

const ASSESSMENT_LABELS = {
  NO_ISSUE: "Không có vấn đề",
  HAS_ISSUE: "Có vấn đề",
}

/**
 * Nút RETAINED_SAMPLE: nhãn chữ cho trạng thái mẫu và trạng thái xác nhận (E10, E14).
 * Trường xác nhận chỉ có khi người xem được phép (ATTP, hoặc người khác sau khi có kết quả).
 */
export function sampleNodeView(node) {
  const hasRetainedSample = pick(node, "hasRetainedSample") !== false
  const sampleStatus = pick(node, "retainedSampleStatus") || null
  const assessmentStatus = pick(node, "assessmentStatus") || null
  const description = pick(node, "assessmentDescription")
  return {
    hasRetainedSample,
    sampleLabel: hasRetainedSample
      ? RETAINED_SAMPLE_LABELS[sampleStatus] || "Mẫu lưu"
      : "Không có mẫu lưu",
    sampleTone: !hasRetainedSample ? "muted" : sampleStatus === "DISPOSED" ? "warning" : "info",
    assessmentStatus: ASSESSMENT_LABELS[assessmentStatus] ? assessmentStatus : null,
    assessmentLabel: ASSESSMENT_LABELS[assessmentStatus] || null,
    assessmentTone: assessmentStatus === "HAS_ISSUE" ? "danger" : "success",
    description: typeof description === "string" && description.trim() ? description.trim() : null,
  }
}

/** Nút MEAL: lỗi chế biến/bảo quản tại bếp (E12). */
export function mealNodeView(node) {
  const kitchenFault = pick(node, "kitchenFault") === true
  const description = pick(node, "kitchenFaultDescription")
  return {
    kitchenFault,
    label: kitchenFault ? "Lỗi chế biến/bảo quản tại bếp" : null,
    description:
      kitchenFault && typeof description === "string" && description.trim()
        ? description.trim()
        : null,
  }
}

/** Tiêu đề hiển thị của nút; nút mẫu không có mẫu lưu luôn ghi rõ "Không có mẫu lưu". */
export function nodeTitle(node) {
  if (node?.type === "RETAINED_SAMPLE" && pick(node, "hasRetainedSample") === false) {
    return "Không có mẫu lưu"
  }
  return node?.label || node?.id || ""
}
