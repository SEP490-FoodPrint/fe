// Điều tra truy xuất ngược: từ một bản ghi, dựng cây nguồn - đích và phạm vi
// cần kiểm tra (be/specs/reverse-trace-graph).
import { EVENT_LABELS } from "./adapter.js"
import { STATUS_LABELS, formatDateTime } from "./lookupAdapter.js"
import {
  LINK_RESULT_NOTES,
  LINK_SOURCE_NOTES,
  chainScopeNote,
  linkLabel,
  linkStateCode,
  proofDifferences,
  supersededNote,
} from "./verification.js"

const text = value => (typeof value === "string" && value ? value : null)
const array = value => (Array.isArray(value) ? value : [])
const count = value => (Number.isFinite(value) && value >= 0 ? Number(value) : 0)

/** Mỗi loại mã nghiệp vụ BGH có thể dán vào ô tìm kiếm. */
export const SEARCH_TYPES = [
  {
    key: "hash",
    label: "Mã giao dịch",
    placeholder: "Dán mã giao dịch blockchain (0x…)",
    hint: "Mã gồm 0x và 64 ký tự, sao chép từ Etherscan hoặc từ nhãn đã niêm phong.",
  },
  {
    key: "delivery",
    label: "Số phiếu giao",
    placeholder: "Nhập số phiếu giao, ví dụ DL-2026-001",
    hint: "Nhập ít nhất 2 ký tự của số phiếu giao.",
  },
  {
    key: "lot",
    label: "Mã lô",
    placeholder: "Nhập mã lô nguyên liệu",
    hint: "Nhập ít nhất 2 ký tự của mã lô ghi trên nhãn.",
  },
  {
    key: "cooking-batch",
    label: "Mã mẻ nấu",
    placeholder: "Nhập mã mẻ nấu",
    hint: "Nhập ít nhất 2 ký tự của mã mẻ nấu.",
  },
]

export const isCodeSearch = type => SEARCH_TYPES.some(item => item.key === type && item.key !== "hash")

/** Nhãn hiển thị cho từng loại nút của cây. */
export const NODE_LABELS = {
  delivery: "Phiếu giao",
  lot: "Lô nguyên liệu",
  "cooking-batch": "Mẻ nấu",
  sample: "Mẫu lưu",
  allocation: "Suất ăn của lớp",
}

export const MEAL_TYPE_LABELS = {
  BREAKFAST: "Bữa sáng",
  LUNCH: "Bữa trưa",
  AFTERNOON: "Bữa chiều",
  DINNER: "Bữa tối",
}

/** Tên tầng trong thông báo "còn nữa": người dùng đọc, không phải khóa kỹ thuật. */
const LAYER_LABELS = {
  lots: "lô nguyên liệu",
  "batch-links": "liên kết lô - mẻ nấu",
  allocations: "lượt phân bổ suất ăn",
}

export const formatDay = value => {
  const day = String(value ?? "").slice(0, 10)
  const parts = day.split("-")
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : "—"
}

export const mealLabel = meal => {
  // Mã bữa của trường (MEAL_1, MEAL_3...) không phải nhãn đọc được: có tên bữa thì chỉ hiện tên bữa.
  const known = MEAL_TYPE_LABELS[meal.mealType]
  if (meal.mealName) return known && known !== meal.mealName ? `${meal.mealName} (${known})` : meal.mealName
  return known || "Bữa ăn"
}

const meal = value => ({
  date: String(value?.date ?? "").slice(0, 10),
  mealType: text(value?.mealType) || "",
  mealName: text(value?.mealName),
})

const lot = value => ({
  id: value.id,
  lotCode: text(value.lotCode) || "—",
  ingredientName: text(value.ingredientName) || "Nguyên liệu",
})

const delivery = value => ({
  id: value.id,
  deliveryNo: text(value.deliveryNo) || "—",
  status: text(value.status) || "",
  receivedAt: text(value.receivedAt),
  receivedAtText: formatDateTime(value.receivedAt),
  lots: array(value.lots).map(lot),
})

const supplier = value => ({
  id: value.id,
  name: text(value.name) || "Nhà cung cấp",
  deliveries: array(value.deliveries).map(delivery),
})

const sample = value => ({
  id: value.id,
  dishName: text(value.dishName) || "Món ăn",
  status: text(value.status) || "",
  sampledAt: text(value.sampledAt),
  sampledAtText: formatDateTime(value.sampledAt),
  disposedAt: text(value.disposedAt),
  disposedAtText: value.disposedAt ? formatDateTime(value.disposedAt) : null,
})

const classRow = value => ({
  mealAllocationId: text(value.mealAllocationId),
  classId: value.classId,
  className: text(value.className) || "Lớp",
  dishName: text(value.dishName) || "Món ăn",
  portions: count(value.portions),
  status: text(value.status) || "",
  distributedAt: text(value.distributedAt),
  distributedAtText: formatDateTime(value.distributedAt),
  date: String(value.date ?? "").slice(0, 10),
  mealType: text(value.mealType) || "",
})

const batch = value => ({
  id: value.id,
  batchCode: text(value.batchCode) || "—",
  status: text(value.status) || "",
  completedAt: text(value.completedAt),
  completedAtText: formatDateTime(value.completedAt),
  serviceDate: String(value.serviceDate ?? "").slice(0, 10),
  mealType: text(value.mealType) || "",
  mealName: text(value.mealName),
  dishes: array(value.dishes).filter(text),
  lotIds: array(value.lotIds).filter(text),
  samples: array(value.samples).map(sample),
  classes: array(value.classes).map(classRow),
})

const verificationOf = value => {
  if (!value || typeof value !== "object") return null
  return {
    dataResult: text(value.dataResult) || "UNVERIFIABLE",
    reason: text(value.reason) || "",
    // Ba mã băm để cạnh nhau: bản dựng lại từ dữ liệu hiện tại, bản hợp đồng
    // đang giữ, và bản sao lưu trong hệ thống (`proof.dataHash`). Người điều tra
    // cần thấy cả ba mới biết cái nào lệch.
    recomputedHash: text(value.recomputedHash),
    onChainHash: text(value.onChainHash),
    storedHashDiverged: value.storedHashDiverged === true,
    transactionCheck: text(value.transactionCheck) || "NOT_CHECKED",
    changedFields: array(value.changedFields).filter(text),
    // "Đã thay đổi gì" kèm giá trị trước/sau: màn này chỉ dành cho nhà trường.
    differences: proofDifferences(value),
    live: value.live === true,
  }
}

const proofLink = (link, kind) => {
  const result = linkStateCode(link)
  return {
    field: text(link.field) || "",
    label: linkLabel(link.field, kind),
    status: text(link.status) || "",
    result,
    sourceState: text(link.sourceState) || "",
    // Phiên bản nguồn đã được pin; cần nói ra vì một liên kết trỏ đúng nhưng
    // tới phiên bản cũ là chuyện bình thường, không phải sai lệch.
    sourceVersion: Number.isFinite(link.sourceVersion) ? Number(link.sourceVersion) : null,
    note: LINK_RESULT_NOTES[result] || LINK_SOURCE_NOTES[text(link.sourceState)] || null,
    supersededNote: supersededNote(link),
    includedHash: text(link.includedHash),
    sourceOnChainHash: text(link.sourceOnChainHash),
    live: link.live === true,
  }
}

const proof = value => ({
  id: value.id,
  kind: value.kind,
  recordId: text(value.recordId),
  version: value.version,
  eventType: value.eventType,
  eventLabel: EVENT_LABELS[value.eventType] || value.eventType,
  dataHash: text(value.dataHash),
  transactionStatus: text(value.transactionStatus) || "",
  statusLabel: STATUS_LABELS[value.transactionStatus] || "",
  transactionHash: text(value.transactionHash),
  blockNumber: text(value.blockNumber),
  networkName: text(value.networkName),
  explorerUrl: text(value.explorerUrl),
  recordedAt: text(value.recordedAt),
  recordedAtText: formatDateTime(value.recordedAt),
  verificationStatus: text(value.verificationStatus) || "NOT_VERIFIED",
  verificationResult: text(value.verificationResult),
  verifiedAt: text(value.verifiedAt),
  // Kết quả kiểm chứng của lượt vừa chạy (be/specs/blockchain-verification).
  // Bảy giá trị, và quan trọng hơn: so dữ liệu dựng lại với hash trong hợp đồng
  // chứ không với bản sao hash lưu trong hệ thống.
  verification: verificationOf(value.verification),
  links: array(value.links).map(link => proofLink(link, value.kind)),
})

/** Kết quả tìm theo mã nghiệp vụ: 0, 1 hay nhiều điểm vào để BGH chọn. */
export function traceCandidates(value) {
  return array(value)
    .filter(row => row?.id && row?.nodeType)
    .map(row => ({
      nodeType: row.nodeType,
      id: row.id,
      title: text(row.title) || NODE_LABELS[row.nodeType] || "Bản ghi",
      subtitle: text(row.subtitle),
      date: text(row.date),
      dateText: row.date ? formatDateTime(row.date) : null,
    }))
}

/**
 * Phạm vi cần kiểm tra. Đây là **phạm vi phải rà**, không phải kết luận sự cố:
 * câu ghi chú đi kèm ở đây để màn hình không thể quên hiển thị.
 */
export const IMPACT_NOTE =
  "Đây là phạm vi cần rà soát, không phải kết luận về sự cố. Việc xác định nguyên nhân cần kiểm tra thực tế."

export function impactRows(impact) {
  return [
    { key: "suppliers", label: "Nhà cung cấp", value: impact.suppliers },
    { key: "deliveries", label: "Phiếu giao", value: impact.deliveries },
    { key: "lots", label: "Lô nguyên liệu", value: impact.lots },
    { key: "batches", label: "Mẻ nấu", value: impact.batches },
    { key: "dishes", label: "Món ăn", value: impact.dishes },
    { key: "samples", label: "Mẫu lưu", value: impact.samples },
    { key: "classes", label: "Lớp đã nhận", value: impact.classes },
    { key: "allocations", label: "Lượt phân bổ", value: impact.allocations },
  ].filter(row => row.value > 0)
}

const impactOf = value => ({
  suppliers: count(value?.suppliers),
  deliveries: count(value?.deliveries),
  lots: count(value?.lots),
  batches: count(value?.batches),
  dishes: count(value?.dishes),
  samples: count(value?.samples),
  classes: count(value?.classes),
  allocations: count(value?.allocations),
  portionsByDish: array(value?.portionsByDish).map(row => ({
    dish: text(row.dish) || "Món ăn",
    portions: count(row.portions),
  })),
  meals: array(value?.meals).map(meal),
  seasoningMeals: array(value?.seasoningMeals).map(meal),
  truncated: value?.truncated === true,
})

/**
 * Câu nói rõ dữ liệu chưa đầy đủ. Backend trả tổng thật của mỗi tầng bị cắt,
 * nên màn hình nói được "còn nữa" thay vì im lặng hiển thị một phần.
 */
export function truncationNote(truncated) {
  const rows = array(truncated).filter(row => count(row.total) > 0)
  if (!rows.length) return null
  const parts = rows.map(row => `${LAYER_LABELS[row.layer] || row.layer}: ${count(row.total)}`)
  return `Dữ liệu quá lớn nên chỉ hiển thị một phần (${parts.join(" · ")}). Hãy tra cứu từ một bản ghi hẹp hơn để xem đủ.`
}

/**
 * Câu kết quả của lần kiểm chứng vừa chạy; null khi người dùng chưa bấm kiểm chứng.
 *
 * Ưu tiên `verification.scope`: một người đi điều tra hỏi "trong phạm vi này có
 * gì bị sửa không", và một danh sách từng bằng chứng không trả lời được câu đó —
 * một dòng MISMATCH lẫn giữa hàng chục dòng khớp rất dễ bị đọc qua.
 */
export function verificationNote(result) {
  if (!result.verification) return null
  const { verifiedCount, truncated, scope } = result.verification
  // `scope` chỉ kết luận trên những bằng chứng lượt này đã kiểm. Khi lượt bị cắt
  // vì vượt giới hạn, "không phát hiện sai lệch" không có nghĩa là cả phạm vi sạch.
  const capNote = truncated
    ? " Số bằng chứng vượt giới hạn mỗi lượt nên kết luận này chỉ tính phần đã kiểm; hãy tra cứu từ bản ghi hẹp hơn để kiểm hết."
    : ""
  const fromScope = chainScopeNote(scope)
  if (fromScope) {
    const scopeText = String(fromScope.text || "").trim().replace(/\.+$/, "")
    return {
      tone: fromScope.tone,
      headline: fromScope.label,
      text: scopeText
        ? `${scopeText}. Đã kiểm ${verifiedCount} bằng chứng.${capNote}`
        : `Đã kiểm ${verifiedCount} bằng chứng.${capNote}`,
    }
  }

  // Backend chưa trả `scope`: đếm theo nhãn từng bằng chứng như trước.
  const mismatched = result.proofs.filter(item => item.verificationStatus === "MISMATCH")
  if (mismatched.length)
    return {
      tone: "error",
      headline: "Phát hiện sai lệch",
      text: `Phát hiện ${mismatched.length} bằng chứng không khớp blockchain. Hãy báo quản trị viên trước khi kết luận.`,
    }
  const failed = result.proofs.filter(item => item.verificationStatus === "FAILED")
  if (failed.length)
    return {
      tone: "warning",
      headline: "Chưa thể kiểm chứng hết",
      text: `Đã kiểm ${verifiedCount} bằng chứng, ${failed.length} bằng chứng chưa đọc được blockchain. Đây không phải dấu hiệu dữ liệu bị sửa.`,
    }
  return {
    tone: verifiedCount ? "success" : "info",
    headline: verifiedCount ? "Các bằng chứng đã kiểm đều khớp" : "Chưa có gì để kiểm chứng",
    text: verifiedCount
      ? `Đã kiểm ${verifiedCount} bằng chứng, tất cả đều khớp blockchain.${capNote}`
      : "Chưa có bằng chứng nào đã niêm phong để kiểm chứng.",
  }
}

/** Dựng kết quả trace; dữ liệu thiếu phần bắt buộc là lỗi, không phải nửa trang. */
export function traceResult(value) {
  if (!value?.root?.id || !value?.root?.nodeType) throw new Error("Dữ liệu truy xuất không hợp lệ.")
  const batches = array(value.downstream?.batches).map(batch)
  const result = {
    root: {
      nodeType: value.root.nodeType,
      id: value.root.id,
      label: text(value.root.label) || NODE_LABELS[value.root.nodeType] || "Bản ghi",
      typeLabel: NODE_LABELS[value.root.nodeType] || "Bản ghi",
    },
    suppliers: array(value.upstream?.suppliers).map(supplier),
    batches,
    seasoningMeals: array(value.downstream?.seasoningMeals).map(meal),
    proofs: array(value.proofs)
      .filter(row => row?.id)
      .map(proof),
    impact: impactOf(value.impact),
    truncated: array(value.truncated).map(row => ({ layer: text(row.layer) || "", total: count(row.total) })),
    verification: value.verification
      ? {
          verifiedCount: count(value.verification.verifiedCount),
          truncated: value.verification.truncated === true,
          scope: value.verification.scope || null,
        }
      : null,
  }
  result.truncationNote = truncationNote(result.truncated)
  result.verificationNote = verificationNote(result)
  return result
}
