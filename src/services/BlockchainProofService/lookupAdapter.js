// Reverse trace: a blockchain transaction hash back to the sealed business step (be/specs/blockchain-hash-lookup).
import { DATA_RESULT_VERDICTS } from "./verification.js"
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
  sealed: "Bản chụp mã hoá trên blockchain",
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

/**
 * Hai trong ba phép kiểm **có** đọc blockchain (`chain`, `transaction`), nên
 * câu cũ — "chỉ đối chiếu các bản ghi bên trong hệ thống" — là sai và đã sửa.
 *
 * Điều không phép nào trong ba làm được là băm lại dữ liệu nghiệp vụ đang sống:
 * cả ba chỉ đối chiếu những thứ đã niêm phong với nhau. Nói ra để người đọc
 * không coi ba dấu "Khớp" là kết luận — kết luận nằm ở `verification`.
 */
export const CHECKS_NOTE =
  "Các phép kiểm này đối chiếu bản đã niêm phong với mã băm, giao dịch và bản chụp mã hoá của nó. Không phép nào băm lại dữ liệu hiện tại, nên kết luận nằm ở phần trên."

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
    // Kết quả đọc trực tiếp từ hợp đồng; `verdict` ở trên không đọc blockchain.
    verification: value.verification
      ? {
          dataResult: text(value.verification.dataResult) || "UNVERIFIABLE",
          reason: text(value.verification.reason) || "",
          recomputedHash: text(value.verification.recomputedHash),
          onChainHash: text(value.verification.onChainHash),
          storedHashDiverged: value.verification.storedHashDiverged === true,
          transactionCheck: text(value.verification.transactionCheck) || "NOT_CHECKED",
          changedFields: array(value.verification.changedFields).filter(text),
          live: value.verification.live === true,
        }
      : null,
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

/**
 * Thẻ kết luận của màn tra cứu. Ưu tiên `verification` vì đó là lần đọc hợp
 * đồng thật; `verdict` chỉ là kết quả so các bản sao nội bộ và sẽ nói "khớp"
 * cả khi dữ liệu đã bị sửa cùng với bản sao mã băm của nó.
 */
export function lookupVerdict(result) {
  const live = result?.verification
  const fromCore = live ? DATA_RESULT_VERDICTS[live.dataResult] : null
  if (fromCore) return { ...fromCore, dataResult: live.dataResult, live: live.live === true }
  const fallback = VERDICTS[result?.verdict] || VERDICTS.UNCHECKED
  return { ...fallback, dataResult: null, live: false }
}

/** Neighbours in reading order, empty groups left out. */
export function groupRelated(items) {
  return RELATIONS.map(({ key, label }) => ({ key, label, items: items.filter(item => item.relation === key) })).filter(
    group => group.items.length > 0,
  )
}

/** The checks that failed, for the banner of a mismatch. */
export const failedChecks = checks => checks.filter(item => item.status === "FAIL")
