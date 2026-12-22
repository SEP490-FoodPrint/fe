/**
 * Hàm thuần cho cây truy xuất (TraceTreeView + chế độ toàn màn hình).
 * Tầng RETAINED_SAMPLE nằm giữa COOKING_BATCH và INGREDIENT_LOT; nút NCC và nguồn cung chỉ có
 * dưới lô được kết luận là nguyên nhân. Màu đỏ chỉ theo `flagged` do backend tính theo đường đi.
 */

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

/** Những dấu hiệu đang có trên cây, để chú giải chỉ hiện mục người xem thực sự thấy. */
export function collectTreeMarks(nodes, marks = { flagged: false, noSample: false, suspended: false }) {
  ;(nodes || []).forEach(node => {
    if (node.flagged === true) marks.flagged = true
    if (node.suspended) marks.suspended = true
    if (node.type === "RETAINED_SAMPLE" && !sampleNodeView(node).hasRetainedSample) {
      marks.noSample = true
    }
    collectTreeMarks(node.children, marks)
  })
  return marks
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
  NO_ISSUE: "Không phải nguyên nhân",
  HAS_ISSUE: "Nguyên nhân",
}

/**
 * Nút RETAINED_SAMPLE: nhãn chữ cho trạng thái mẫu và trạng thái xác nhận (E10, E14).
 * Trường xác nhận chỉ có sau khi hồ sơ có kết quả kiểm tra.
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
    assessmentStatus: ASSESSMENT_LABELS[assessmentStatus] ? assessmentStatus : null,
    assessmentLabel: ASSESSMENT_LABELS[assessmentStatus] || null,
    assessmentTone: assessmentStatus === "HAS_ISSUE" ? "danger" : "success",
    description: typeof description === "string" && description.trim() ? description.trim() : null,
  }
}

/** Nút MEAL: ngày ăn là trường riêng, không ghép vào tên bữa. */
export function mealNodeDate(node) {
  const [year, month, day] = String(pick(node, "mealDate") || "").split("-")
  return year && month && day ? `${day}/${month}/${year}` : null
}

/** Tiêu đề hiển thị của nút: tên bữa không kèm ngày; nút mẫu là trạng thái mẫu lưu. */
export function nodeTitle(node) {
  if (node?.type === "RETAINED_SAMPLE") return sampleNodeView(node).sampleLabel
  if (node?.type === "MEAL" && pick(node, "mealName")) return pick(node, "mealName")
  return node?.label || node?.id || ""
}
