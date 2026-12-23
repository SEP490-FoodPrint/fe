/**
 * Hàm thuần cho cây truy xuất (TraceTreeView + chế độ toàn màn hình).
 * Chưa có kết quả, một cây INVESTIGATION: lớp học → bữa ăn → món ăn → mẻ nấu → mẫu lưu → lô nguyên liệu.
 * Có kết quả, hai cây gốc mẫu lưu, mỗi cây một tab:
 * - CLASSES: mẫu lưu → mẻ nấu → món ăn → bữa ăn → lớp học.
 * - LOTS: mẫu lưu → nguyên liệu → nhà cung cấp → nguồn cung.
 * Màu đỏ chỉ theo `flagged` của backend: chính đối tượng đó được kết luận là nguyên nhân.
 */

export const TRACE_TAB = { INVESTIGATION: "INVESTIGATION", CLASSES: "CLASSES", LOTS: "LOTS" }

const TREE_FIELDS = {
  [TRACE_TAB.INVESTIGATION]: "investigationTree",
  [TRACE_TAB.CLASSES]: "affectedClassTree",
  [TRACE_TAB.LOTS]: "violatingLotTree",
}

const CULPRIT_TYPES = new Set(["SUPPLIER", "SOURCE_FACILITY"])
export const SYNC_HIGHLIGHT_TYPES = CULPRIT_TYPES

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

export function getTreeRoots(data, tab) {
  const roots = data?.[TREE_FIELDS[tab]]
  return Array.isArray(roots) ? roots : []
}

/** Chỉ chia tab sau khi có kết quả; trước đó là một cây nên không có tab. */
export function getTraceTabs(data) {
  if (!data?.culpritsVisible) return []
  return [
    { value: TRACE_TAB.CLASSES, label: "Lớp liên đới" },
    { value: TRACE_TAB.LOTS, label: "Lô vi phạm" },
  ]
}

export function getTraceEmptyText(data) {
  return data?.culpritsVisible && data.snapshotVersion != null
    ? "Kết quả kiểm tra không xác định mẫu lưu nào là nguyên nhân"
    : "Chưa có dữ liệu truy xuất"
}

/**
 * Nhà trường (BGH, GVCN, phụ huynh) chỉ xem dữ liệu truy xuất sau khi ATTP công bố kết quả;
 * hồ sơ đã hủy thì sẽ không có kết quả nên không báo chờ.
 */
export function getTraceVisibility({ isAuthority, hasResult, isCancelled }) {
  if (isAuthority || hasResult) return "VISIBLE"
  return isCancelled ? "HIDDEN" : "WAITING"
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

/**
 * Danh sách NCC, nguồn cung duy nhất trên cây lô vi phạm, để hộp thoại chế tài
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
 * Nút RETAINED_SAMPLE: mẻ nấu, thời điểm lấy mẫu, nhãn chữ cho trạng thái mẫu và trạng thái xác nhận.
 * Trường xác nhận chỉ có sau khi hồ sơ có kết quả kiểm tra.
 */
export function sampleNodeView(node) {
  const hasRetainedSample = pick(node, "hasRetainedSample") !== false
  const sampleStatus = pick(node, "retainedSampleStatus") || null
  const assessmentStatus = pick(node, "assessmentStatus") || null
  const description = pick(node, "assessmentDescription")
  return {
    hasRetainedSample,
    batchCode: pick(node, "batchCode") || null,
    sampledAt: pick(node, "sampledAt") || null,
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

/** Mã các lô của nút nguyên liệu, nhà cung cấp. */
export function nodeLotCodes(node) {
  return (Array.isArray(node?.lots) ? node.lots : []).map(lot => lot?.lotCode).filter(Boolean)
}

/** Tiêu đề của nút: tên bữa không kèm ngày; mẫu lưu làm gốc là tên món, nằm dưới mẻ nấu là trạng thái mẫu. */
export function nodeTitle(node) {
  if (node?.type === "RETAINED_SAMPLE") return pick(node, "dishName") || sampleNodeView(node).sampleLabel
  if (node?.type === "MEAL" && pick(node, "mealName")) return pick(node, "mealName")
  return node?.label || node?.id || ""
}
