// Reverse trace: a blockchain transaction hash back to the sealed business step (be/specs/blockchain-hash-lookup).
import { EVENT_LABELS } from "./adapter.js"

const HASH_PATTERN = /^0x[0-9a-fA-F]{64}$/

/** Message of the backend when the hash is unknown (or out of scope); any other 404 is a missing route. */
export const LOOKUP_NOT_FOUND_MESSAGE = "Không tìm thấy mã này trong hệ thống"

export const normalizeHash = value => String(value ?? "").trim()
export const isLookupHash = value => HASH_PATTERN.test(normalizeHash(value))

export const VERDICTS = {
  MATCH: {
    tone: "success",
    title: "Khớp với blockchain",
    description: "Dữ liệu đã niêm phong đúng như bản được ghi trên blockchain.",
  },
  MISMATCH: {
    tone: "error",
    title: "Không khớp với blockchain",
    description: "Dữ liệu trong hệ thống khác với bản đã ghi trên blockchain. Hãy báo cho quản trị viên.",
  },
  NOT_ON_CHAIN: {
    tone: "info",
    title: "Chưa ghi lên blockchain",
    description: "Dữ liệu đã được chốt trong hệ thống nhưng chưa có trên blockchain.",
  },
  UNCHECKED: {
    tone: "warning",
    title: "Chưa kiểm tra được",
    description: "Lúc này chưa đối chiếu được với blockchain. Đây không phải dấu hiệu dữ liệu bị sửa.",
  },
}

export const CHECK_LABELS = {
  snapshot: "Dữ liệu lưu trong hệ thống",
  chain: "Mã băm trên blockchain",
  transaction: "Giao dịch trên blockchain",
}

export const CHECK_STATUSES = {
  PASS: { tone: "success", label: "Khớp" },
  FAIL: { tone: "error", label: "Không khớp" },
  SKIPPED: { tone: "neutral", label: "Chưa kiểm tra" },
}

export const RELATIONS = [
  { key: "UPSTREAM", label: "Bước trước" },
  { key: "SAME_RECORD", label: "Cùng bản ghi" },
  { key: "DOWNSTREAM", label: "Bước sau" },
]

export const STATUS_LABELS = {
  PREPARED: "Đang chờ ghi",
  SUBMITTED: "Đang ghi",
  CONFIRMED: "Đã niêm phong",
  FAILED: "Ghi chưa thành công",
}

const text = value => (typeof value === "string" && value ? value : null)
const array = value => (Array.isArray(value) ? value : [])

export function formatDateTime(value) {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  const pad = number => String(number).padStart(2, "0")
  return `${pad(date.getHours())}:${pad(date.getMinutes())} · ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

const check = value => ({
  key: value.key,
  label: CHECK_LABELS[value.key] || value.key,
  status: CHECK_STATUSES[value.status] ? value.status : "SKIPPED",
  message: text(value.message) || "",
})

const section = value => ({
  title: text(value.title) || "",
  rows: array(value.rows).map(row => ({
    primary: text(row.primary) || "—",
    secondary: text(row.secondary),
    // Lines shown when the row opens: a delivery item's lots, or a dish's ingredients.
    children: array(row.children).map(child => ({ primary: text(child.primary) || "—", secondary: text(child.secondary) })),
    // Delivery items only: where the lots went. null = not looked up, [] = not used yet.
    usedBy: Array.isArray(row.usedBy) ? row.usedBy.filter(item => text(item)) : null,
  })),
})

const related = value => ({
  relation: value.relation,
  kind: value.kind,
  eventType: value.eventType,
  eventLabel: EVENT_LABELS[value.eventType] || value.eventType,
  version: value.version,
  title: text(value.title) || EVENT_LABELS[value.eventType] || "",
  transactionStatus: value.transactionStatus,
  statusLabel: STATUS_LABELS[value.transactionStatus] || "",
  transactionHash: text(value.transactionHash),
  recordedAt: text(value.recordedAt),
})

/** Validates and shapes the lookup response; anything unexpected is an error, never half a page. */
export function lookupResult(value) {
  if (!value?.proof?.id || !VERDICTS[value.verdict] || !value.summary) throw new Error("Dữ liệu tra cứu không hợp lệ.")
  const { proof } = value
  return {
    verdict: value.verdict,
    matchedBy: value.matchedBy,
    chainRecordId: text(value.chainRecordId),
    proof: {
      id: proof.id,
      kind: proof.kind,
      version: proof.version,
      eventType: proof.eventType,
      eventLabel: EVENT_LABELS[proof.eventType] || proof.eventType,
      dataHash: text(proof.dataHash),
      transactionStatus: proof.transactionStatus,
      transactionHash: text(proof.transactionHash),
      blockNumber: text(proof.blockNumber),
      networkName: text(proof.networkName),
      contractAddress: text(proof.contractAddress),
      explorerUrl: text(proof.explorerUrl),
      recordedAt: text(proof.recordedAt),
    },
    checks: array(value.checks).map(check),
    summary: {
      title: text(value.summary.title) || "",
      subtitle: text(value.summary.subtitle),
      overview: text(value.summary.overview),
      facts: array(value.summary.facts).map(fact => ({
        label: fact.label,
        value: fact.format === "datetime" ? formatDateTime(fact.value) : fact.value,
      })),
      sections: array(value.summary.sections).map(section),
    },
    related: array(value.related).map(related),
  }
}

/** Neighbours in reading order, empty groups left out. */
export function groupRelated(items) {
  return RELATIONS.map(({ key, label }) => ({ key, label, items: items.filter(item => item.relation === key) })).filter(
    group => group.items.length > 0,
  )
}

/** The checks that failed, for the banner of a mismatch. */
export const failedChecks = checks => checks.filter(item => item.status === "FAIL")
