import assert from "node:assert/strict"
import { test } from "node:test"
import {
  buildBlockchainSteps,
  buildVerificationSummary,
  recordStateCode,
  worstStateCode,
  storedHashNote,
  RECORD_STATES,
  LINK_STATUS_LABELS,
} from "../src/pages/SCHOOL/MealTraceability/component/traceabilityBlockchainAdapter.js"
import {
  PROOF_VERDICTS,
  correctionCount,
  versionLabel,
  differenceSummary,
  differencesHaveValues,
  proofDifferences,
} from "../src/services/BlockchainProofService/verification.js"

const HASH = `0x${"a".repeat(64)}`
const TX = `0x${"b".repeat(64)}`

const node = (over = {}) => ({
  id: over.id || "proof-1",
  kind: over.kind || "deliveries",
  recordId: over.recordId || "del-1",
  eventType: over.eventType || "DELIVERY_INSPECTED",
  version: 3,
  dataHash: HASH,
  transactionStatus: "CONFIRMED",
  transactionHash: TX,
  blockNumber: "123",
  networkName: "sepolia",
  explorerUrl: `https://sepolia.etherscan.io/tx/${TX}`,
  recordedAt: "2026-12-05T03:00:00.000Z",
  createdAt: "2026-12-05T02:59:00.000Z",
  verificationStatus: "NOT_VERIFIED",
  verificationResult: null,
  verifiedAt: null,
  links: [],
  ...over,
})

const delivery = (id, over = {}) => ({
  id,
  deliveryNo: `PG-${id}`,
  batchNo: null,
  status: "RECEIVED",
  receivedAt: "2026-12-05T01:00:00.000Z",
  arrivedAt: "2026-12-05T00:30:00.000Z",
  approvals: [],
  lots: [],
  ...over,
})

function traceData({ nodes = [], deliveries = [], error = null, verification = null, batches = [] } = {}) {
  return {
    school: { id: "s1", name: "Trường A" },
    grade: { id: "g1", name: "Khối 1" },
    meal: { mealDate: "2026-12-05", mealType: "LUNCH", mealName: null },
    dishes: [
      {
        dishId: "dish-1",
        dishName: "Gà kho",
        suppliers: [{ id: "sup-1", name: "NCC A", deliveries }],
        batches,
        process: { deliver: {} },
      },
    ],
    blockchainProof: { nodes, intact: true, ...(verification ? { verification } : {}) },
    blockchainProofError: error,
  }
}

const stepsOf = (data, opts) =>
  buildBlockchainSteps(data, data.dishes[0], [], opts)

test("trạng thái bản ghi: chỉ tin kết quả kiểm khi checked", () => {
  // Kết quả kiểm lưu sẵn trong DB không được phép nói "đã xác thực".
  const confirmedVerified = node({ verificationStatus: "VERIFIED" })
  assert.equal(recordStateCode(confirmedVerified, false), "UNCHECKED")
  assert.equal(recordStateCode(confirmedVerified, true), "VERIFIED")

  assert.equal(
    recordStateCode(node({ verificationStatus: "MISMATCH" }), true),
    "MISMATCH",
  )
  assert.equal(
    recordStateCode(node({ verificationStatus: "FAILED" }), true),
    "UNVERIFIABLE",
  )
  // Trạng thái gửi thắng kết quả kiểm cũ.
  assert.equal(
    recordStateCode(node({ transactionStatus: "PREPARED" }), true),
    "PENDING",
  )
  assert.equal(
    recordStateCode(node({ transactionStatus: "SUBMITTED" }), false),
    "PENDING",
  )
  assert.equal(
    recordStateCode(node({ transactionStatus: "FAILED" }), true),
    "MISSING",
  )
})

test("huy hiệu chặng lấy trạng thái nặng nhất, không còn 'một cái tốt che tất cả'", () => {
  assert.equal(worstStateCode(["VERIFIED", "MISMATCH"]), "MISMATCH")
  assert.equal(worstStateCode(["VERIFIED", "PENDING"]), "PENDING")
  assert.equal(worstStateCode(["VERIFIED"]), "VERIFIED")
  assert.equal(worstStateCode([]), null)
  assert.ok(RECORD_STATES.MISMATCH.label.includes("không khớp"))

  const data = traceData({
    deliveries: [delivery("del-1"), delivery("del-2")],
    nodes: [
      node({ id: "p1", recordId: "del-1", verificationStatus: "VERIFIED" }),
      node({ id: "p2", recordId: "del-2", verificationStatus: "MISMATCH" }),
    ],
  })
  const step2 = stepsOf(data, { checked: true })[1]
  assert.equal(step2.stepStateCode, "MISMATCH")
  assert.equal(step2.records.length, 2)
  assert.equal(step2.records[0].stateCode, "VERIFIED")
})

test("bản ghi giữ đủ trường từng bị bỏ và lọc explorerUrl lạ", () => {
  const data = traceData({
    deliveries: [delivery("del-1")],
    nodes: [
      node({
        id: "p1",
        recordId: "del-1",
        explorerUrl: "https://evil.example.com/tx/abc",
        links: [
          { field: "declarationHash", status: "MATCH", sourceState: "CONFIRMED" },
        ],
      }),
    ],
  })
  const record = stepsOf(data, { checked: false })[1].records[0]
  assert.equal(record.version, 3)
  assert.equal(record.networkName, "sepolia")
  assert.equal(record.dataHash, HASH)
  assert.equal(record.txHash, TX)
  // URL không phải etherscan.io bị loại, không render href lạ.
  assert.equal(record.explorerUrl, null)
  assert.equal(record.links.length, 1)
  assert.equal(record.links[0].label, "Khai báo giao hàng của nhà cung cấp")
  assert.equal(record.links[0].status, "MATCH")
  assert.equal(record.links[0].sourceNote, null)
})

test("nhiều lô cùng trỏ về kiểm nhận: đánh số, không lộ id nội bộ", () => {
  const data = traceData({
    deliveries: [delivery("del-1")],
    nodes: [
      node({
        id: "p1",
        kind: "cooking-batches",
        recordId: "cb-1",
        eventType: "COOKING_COMPLETED",
        links: [
          {
            field: "lots.1111.deliveryInspectionHash",
            status: "MATCH",
            sourceState: "CONFIRMED",
          },
          {
            field: "lots.2222.deliveryInspectionHash",
            status: "MISMATCH",
            sourceState: "PENDING",
          },
        ],
      }),
    ],
  })
  data.dishes[0].batches = [
    { cookingBatchId: "cb-1", batchCode: "CB-001", completedAt: "2026-12-05T04:00:00.000Z" },
  ]
  const record = stepsOf(data, { checked: false })[2].records[0]
  assert.deepEqual(
    record.links.map(l => l.label),
    [
      "Biên bản kiểm nhận nguyên liệu (lô 1)",
      "Biên bản kiểm nhận nguyên liệu (lô 2)",
    ],
  )
  assert.ok(!record.links.some(l => l.label.includes("1111")))
  assert.equal(
    record.links[1].sourceNote,
    "Bằng chứng nguồn đang chờ ghi lên blockchain",
  )
})

test("hộp bằng chứng: liên kết chưa đối chiếu blockchain đọc là Chưa kiểm chứng, không phải Khớp", () => {
  const link = (lot, result, live) => ({
    field: `lots.${lot}.deliveryInspectionHash`,
    status: result,
    result,
    sourceState: "CONFIRMED",
    live,
  })
  const data = traceData({
    deliveries: [delivery("del-1")],
    nodes: [
      node({
        id: "p1",
        kind: "cooking-batches",
        recordId: "cb-1",
        eventType: "COOKING_COMPLETED",
        links: [link("1111", "MATCH", false), link("2222", "MATCH", true), link("3333", "MISMATCH", false)],
      }),
    ],
  })
  data.dishes[0].batches = [
    { cookingBatchId: "cb-1", batchCode: "CB-001", completedAt: "2026-12-05T04:00:00.000Z" },
  ]
  const links = stepsOf(data, { checked: false })[2].records[0].links
  assert.deepEqual(links.map(l => l.result), ["UNCHECKED", "MATCH", "MISMATCH"])
  assert.deepEqual(links.map(l => l.live), [false, true, false])
  // Nhãn mà hộp bằng chứng và modal đợt giao in ra.
  assert.deepEqual(
    links.map(l => LINK_STATUS_LABELS[l.result].label),
    ["Chưa kiểm chứng", "Khớp", "Không khớp"],
  )
})

test("phân đợt nhập theo batchNo thật, không chia đôi theo thời gian, không đợt rỗng", () => {
  // Không phiếu nào có batchNo: một nhóm "Giao hàng" duy nhất.
  const noBatch = traceData({
    deliveries: [delivery("del-1"), delivery("del-2"), delivery("del-3")],
  })
  const rounds1 = stepsOf(noBatch, {})[0].deliveryRounds
  assert.equal(rounds1.length, 1)
  assert.equal(rounds1[0].title, "Giao hàng")
  assert.equal(rounds1[0].items.length, 3)

  // batchNo 1 và 2 thật: hai đợt đúng số; phiếu lẻ (nhập kho, đồ lưu kho) vào "Nhập kho trước đó".
  const mixed = traceData({
    deliveries: [
      delivery("del-1", { batchNo: 2 }),
      delivery("del-2", { batchNo: 1 }),
      delivery("del-3"),
    ],
  })
  const rounds2 = stepsOf(mixed, {})[0].deliveryRounds
  assert.deepEqual(
    rounds2.map(r => r.title),
    ["Đợt nhập hàng 1", "Đợt nhập hàng 2", "Nhập kho trước đó"],
  )
  assert.ok(rounds2.every(r => r.items.length === 1))

  // Chỉ một batchNo: không sinh thẻ đợt 2 rỗng.
  const single = traceData({ deliveries: [delivery("del-1", { batchNo: 1 })] })
  const rounds3 = stepsOf(single, {})[0].deliveryRounds
  assert.equal(rounds3.length, 1)
  assert.equal(rounds3[0].title, "Đợt nhập hàng 1")
})

test("lưu mẫu và tiêu hủy mẫu là các dòng riêng, lưu trước, hủy sau", () => {
  const data = traceData({ deliveries: [delivery("del-1")] })
  data.dishes[0].batches = [
    {
      cookingBatchId: "cb-1",
      batchCode: "CB-001",
      completedAt: "2026-12-05T04:00:00.000Z",
      retainedSample: { id: "sm-1", sampledAt: "2026-12-05T04:30:00.000Z" },
    },
  ]
  data.blockchainProof.nodes = [
    node({
      id: "p-disposed",
      kind: "retained-samples",
      recordId: "sm-1",
      eventType: "SAMPLE_DISPOSED",
    }),
    node({
      id: "p-stored",
      kind: "retained-samples",
      recordId: "sm-1",
      eventType: "SAMPLE_STORED",
    }),
  ]
  const step4 = stepsOf(data, {})[3]
  assert.deepEqual(
    step4.records.map(r => r.label),
    ["Lưu mẫu · CB-001", "Tiêu huỷ mẫu · CB-001"],
  )
})

test("tổng quan xác thực: ba câu kết luận và số đếm", () => {
  // Chưa bấm kiểm chứng: trung tính, không màu xanh.
  const idle = buildVerificationSummary(
    traceData({ deliveries: [delivery("del-1")], nodes: [node({})] }),
    { checked: false },
  )
  assert.equal(idle.tone, "neutral")
  assert.equal(idle.headline, "Chưa kiểm chứng với blockchain")
  assert.equal(idle.counts.unchecked, 1)

  // Backend không dựng được chuỗi: không che lỗi nữa.
  const broken = buildVerificationSummary(
    traceData({ error: "Chuỗi bằng chứng đang tạm ngắt" }),
    { checked: false },
  )
  assert.equal(broken.tone, "warning")
  assert.equal(broken.detail, "Chuỗi bằng chứng đang tạm ngắt")

  // Có sai lệch: kết luận sai lệch thắng mọi số đếm khác.
  const bad = buildVerificationSummary(
    traceData({
      nodes: [
        node({ id: "p1", verificationStatus: "VERIFIED", verifiedAt: "2026-12-05T05:00:00.000Z" }),
        node({ id: "p2", verificationStatus: "MISMATCH", verifiedAt: "2026-12-05T05:00:00.000Z" }),
      ],
    }),
    { checked: true },
  )
  assert.equal(bad.tone, "error")
  assert.equal(bad.headline, "Phát hiện sai lệch dữ liệu")
  assert.equal(bad.counts.mismatched, 1)
  assert.equal(bad.counts.verified, 1)

  // Mọi bằng chứng đã kiểm đều khớp, còn một cái đang chờ: vẫn nêu rõ phần chờ.
  const good = buildVerificationSummary(
    traceData({
      nodes: [
        node({ id: "p1", verificationStatus: "VERIFIED", verifiedAt: "2026-12-05T05:00:00.000Z" }),
        node({ id: "p2", transactionStatus: "PREPARED", transactionHash: null }),
      ],
    }),
    { checked: true },
  )
  assert.equal(good.tone, "success")
  assert.equal(good.headline, "Các bằng chứng đã kiểm đều khớp")
  assert.ok(good.detail.includes("1 đang ghi nhận"))

  // Không kiểm được cái nào: "chưa thể kiểm chứng", không phải sai lệch.
  const rpcDown = buildVerificationSummary(
    traceData({ nodes: [node({ id: "p1", verificationStatus: "FAILED" })] }),
    { checked: true },
  )
  assert.equal(rpcDown.tone, "warning")
  assert.equal(rpcDown.headline, "Chưa thể kiểm chứng")
})

// BC-05 đợt 2: giao diện đọc `verification.dataResult` (7 giá trị) và `chainResult`
// của backend, thay cho cột `verificationStatus` 4 giá trị và cờ `intact`.

test("BC05-2 bằng chứng không hợp lệ có nhãn riêng, không gộp vào dữ liệu không khớp", () => {
  const invalid = node({
    verificationStatus: "MISMATCH",
    verification: { dataResult: "INVALID_PROOF", storedHashDiverged: false },
  })
  assert.equal(recordStateCode(invalid, true), "INVALID_PROOF")
  assert.equal(RECORD_STATES.INVALID_PROOF.tone, "error")
  assert.notEqual(
    RECORD_STATES.INVALID_PROOF.label,
    RECORD_STATES.MISMATCH.label,
  )

  const changed = node({
    verificationStatus: "MISMATCH",
    verification: { dataResult: "MISMATCH", storedHashDiverged: false },
  })
  assert.equal(recordStateCode(changed, true), "MISMATCH")
})

test("BC05-2 cả bảy giá trị dataResult đều có nhãn", () => {
  const map = {
    MATCH: "VERIFIED",
    MISMATCH: "MISMATCH",
    INVALID_PROOF: "INVALID_PROOF",
    UNVERIFIABLE: "UNVERIFIABLE",
    PENDING: "PENDING",
    MISSING_PROOF: "MISSING",
    NOT_ANCHORED: "PENDING",
  }
  for (const [dataResult, expected] of Object.entries(map)) {
    const code = recordStateCode(node({ verification: { dataResult } }), true)
    assert.equal(code, expected, dataResult)
    assert.ok(RECORD_STATES[code], `thiếu nhãn cho ${code}`)
  }
})

test("BC05-2 chưa bấm kiểm chứng thì dataResult không được tin", () => {
  const verified = node({ verification: { dataResult: "MATCH" } })
  assert.equal(recordStateCode(verified, false), "UNCHECKED")
  // Cả bản ghi đã bị sửa cũng không được hiện là sai khi chưa kiểm: kết quả lưu
  // trong cơ sở dữ liệu có thể cũ hoặc đã bị sửa.
  const broken = node({ verification: { dataResult: "MISMATCH" } })
  assert.equal(recordStateCode(broken, false), "UNCHECKED")
})

test("BC05-2 bản sao mã băm bị sửa được nói ra nhưng không hạ nhãn bản ghi", () => {
  const diverged = node({
    verificationStatus: "VERIFIED",
    verification: { dataResult: "MATCH", storedHashDiverged: true },
  })
  assert.equal(recordStateCode(diverged, true), "VERIFIED")
  assert.match(storedHashNote(diverged, true), /bản sao mã băm/)
  // Chưa kiểm thì không nói gì.
  assert.equal(storedHashNote(diverged, false), null)
  assert.equal(
    storedHashNote(node({ verification: { dataResult: "MATCH" } }), true),
    null,
  )
})

test("BC05-2 tổng quan dùng chainResult của backend, không tự suy ra", () => {
  const nodes = [node({ verification: { dataResult: "MATCH" } })]
  const violation = buildVerificationSummary(
    traceData({
      nodes,
      verification: {
        chainResult: "INTEGRITY_VIOLATION",
        reason: "Liên kết giữa các công đoạn không khớp blockchain",
        linkIntegrity: { ok: 0, broken: 1, notLinked: 0, unverifiable: 0 },
        coverage: { proofs: 1, anchored: 1, pending: [], missing: [] },
        corrections: [],
      },
    }),
    { checked: true },
  )
  // Node khớp, nhưng liên kết đứt: chuỗi vẫn phải báo sai lệch.
  assert.equal(violation.tone, "error")
  assert.equal(violation.chainResult, "INTEGRITY_VIOLATION")
  assert.match(violation.headline, /liên kết/i)
})

test("BC05-2 chuỗi VERIFIED nói rõ toàn bộ khớp, và điều chỉnh không làm mất hiệu lực", () => {
  const summary = buildVerificationSummary(
    traceData({
      nodes: [node({ verification: { dataResult: "MATCH" } })],
      verification: {
        chainResult: "VERIFIED",
        reason: "Mọi công đoạn khớp bản ghi trên blockchain",
        linkIntegrity: { ok: 1, broken: 0, notLinked: 0, unverifiable: 0 },
        coverage: { proofs: 1, anchored: 1, pending: [], missing: [] },
        corrections: [{ kind: "deliveries", recordId: null, version: 2 }],
      },
    }),
    { checked: true },
  )
  assert.equal(summary.tone, "success")
  assert.equal(summary.chainResult, "VERIFIED")
  assert.equal(summary.corrections, 1)
  assert.match(summary.detail, /không làm chuỗi mất hiệu lực/)

  // Một bản ghi điều chỉnh hai lần là một bản ghi, không phải hai.
  const twice = buildVerificationSummary(
    traceData({
      // Backend không kèm recordId trong `corrections`; đếm từ các bằng chứng.
      nodes: [
        node({ id: "v1", version: 1, verification: { dataResult: "MATCH" } }),
        node({ id: "v2", version: 2, verification: { dataResult: "MATCH" } }),
        node({ id: "v3", version: 3, verification: { dataResult: "MATCH" } }),
      ],
      verification: {
        chainResult: "VERIFIED",
        reason: "Mọi công đoạn khớp bản ghi trên blockchain",
        linkIntegrity: { ok: 3, broken: 0, notLinked: 0, unverifiable: 0 },
        coverage: { proofs: 3, anchored: 3, pending: [], missing: [] },
        corrections: [
          { kind: "deliveries", recordId: null, version: 2 },
          { kind: "deliveries", recordId: null, version: 3 },
        ],
      },
    }),
    { checked: true },
  )
  assert.equal(twice.corrections, 1)
  assert.match(twice.detail, /^Có 1 bản ghi đã được điều chỉnh/)
})

test("BC05-2 backend chưa trả verification thì giữ nguyên cách đếm cũ", () => {
  const summary = buildVerificationSummary(
    traceData({
      nodes: [node({ verificationStatus: "MISMATCH" })],
    }),
    { checked: true },
  )
  assert.equal(summary.tone, "error")
  assert.equal(summary.chainResult, null)
  assert.equal(summary.counts.mismatched, 1)
})

test("BC05-2 mọi kết quả liên kết đều có nhãn, và chỉ ba loại là lỗi đỏ", () => {
  const results = [
    "MATCH",
    "MISMATCH",
    "WRONG_SOURCE",
    "MISSING_LINK",
    "EXTRA_LINK",
    "SOURCE_MISSING",
    "SOURCE_PENDING",
    "NOT_LINKED",
    "UNVERIFIABLE",
    "SOURCE_POLICY_OFF",
  ]
  for (const result of results)
    assert.ok(LINK_STATUS_LABELS[result], `thiếu nhãn cho ${result}`)
  const red = results.filter((r) => LINK_STATUS_LABELS[r].tone === "error")
  assert.deepEqual(red, ["MISMATCH", "WRONG_SOURCE", "MISSING_LINK", "EXTRA_LINK"])
})

// specs/grade-batch-lots: nhãn cũ ghi "N lô" cho số mẻ nấu. Nay lô nguyên liệu
// thật đã hiện trên trang nên chữ đó làm người đọc hiểu sai.
test("bước chế biến nói số mẻ và số lô, không gọi mẻ là lô", () => {
  const lot = (id, code) => ({ ingredientLotId: id, lotCode: code, ingredientName: "Gà", deliveryNo: "FP-DE-1", supplierName: "NCC A" })
  const data = traceData({
    batches: [
      { cookingBatchId: "b1", batchCode: "FP-CB-1", completedAt: "2026-12-05T04:00:00Z", retainedSample: null, lots: [lot("l1", "LOT-A"), lot("l2", "LOT-B")] },
      // Lô l1 dùng ở cả hai mẻ: đếm một lần.
      { cookingBatchId: "b2", batchCode: "FP-CB-2", completedAt: "2026-12-05T05:00:00Z", retainedSample: null, lots: [lot("l1", "LOT-A")] },
    ],
  })
  const step = stepsOf(data).find(s => s.shortLabel === "Chế biến")
  assert.deepEqual(step.badges, ["2 mẻ", "2 lô nguyên liệu"])

  // Mẻ chưa ghi nhận lô nào thì không hiện nhãn lô rỗng.
  const noLots = traceData({ batches: [{ cookingBatchId: "b1", batchCode: "FP-CB-1", retainedSample: null, lots: [] }] })
  assert.deepEqual(stepsOf(noLots).find(s => s.shortLabel === "Chế biến").badges, ["1 mẻ"])
})

// Truy xuất tự kiểm chứng khi mở và nói rõ đã thay đổi gì (be/specs/verification-differences).

test("tự kiểm chứng: lúc chờ ghi Đang kiểm chứng, không phải Chưa kiểm chứng", () => {
  const data = traceData({ deliveries: [delivery("del-1")], nodes: [node({ id: "p1", recordId: "del-1" })] })
  const record = stepsOf(data, { checking: true })[1].records[0]
  assert.equal(record.stateCode, "CHECKING")
  assert.equal(record.state, RECORD_STATES.CHECKING)

  const waiting = buildVerificationSummary(data, { checking: true })
  assert.equal(waiting.tone, "info")
  assert.equal(waiting.checking, true)
  assert.equal(waiting.canRetry, false)
  assert.match(waiting.headline, /Đang kiểm chứng/)

  // Bằng chứng đang chờ ghi lên blockchain vẫn là "đang ghi nhận", không bị kéo sang "đang kiểm".
  const pending = stepsOf(traceData({ deliveries: [delivery("del-1")], nodes: [node({ recordId: "del-1", transactionStatus: "PREPARED" })] }), { checking: true })
  assert.equal(pending[1].records[0].stateCode, "PENDING")
})

test("tự kiểm chứng: chỉ có nút Thử lại khi lượt kiểm không chạy được", () => {
  const data = traceData({ nodes: [node({})] })
  const failed = buildVerificationSummary(data, { failed: true })
  assert.equal(failed.tone, "warning")
  assert.equal(failed.canRetry, true)
  assert.match(failed.detail, /không phải dấu hiệu dữ liệu bị sửa/)

  const done = buildVerificationSummary(traceData({ nodes: [node({ verification: { dataResult: "MATCH" } })] }), {
    checked: true,
    verifiedAt: "2026-12-05T05:07:00.000Z",
  })
  assert.equal(done.canRetry, false)
  assert.ok(done.verifiedAtText.includes("05/12/2026"))

  const rpcDown = buildVerificationSummary(
    traceData({
      nodes: [node({ verification: { dataResult: "UNVERIFIABLE" } })],
      verification: {
        chainResult: "UNVERIFIABLE",
        reason: "Không đọc được blockchain",
        linkIntegrity: { ok: 0, broken: 0, notLinked: 0, unverifiable: 0 },
        coverage: { proofs: 1, anchored: 1, pending: [], missing: [] },
        corrections: [],
      },
    }),
    { checked: true },
  )
  assert.equal(rpcDown.canRetry, true)
})

test("bằng chứng không khớp mang danh sách đã thay đổi; chưa kiểm thì không có", () => {
  const verification = {
    dataResult: "MISMATCH",
    differences: [
      { subject: "Thịt gà", field: null, label: "Số lượng giao", change: "CHANGED", before: null, after: null },
      { subject: "Rau cải", field: null, label: "Số lượng giao", change: "CHANGED", before: null, after: null },
      { subject: "Trứng", field: null, label: "Được thêm sau khi niêm phong", change: "ADDED", before: null, after: null },
      { subject: null, field: null, label: "", change: "CHANGED" },
      { subject: null, field: null, label: "Lạ", change: "RENAMED" },
    ],
  }
  const data = traceData({ deliveries: [delivery("del-1")], nodes: [node({ recordId: "del-1", verification })] })
  const record = stepsOf(data, { checked: true })[1].records[0]
  assert.equal(record.stateCode, "MISMATCH")
  assert.equal(record.differences.items.length, 3)
  assert.equal(record.differences.unknown, false)
  // Trang công khai: chỉ nhãn, không giá trị.
  assert.equal(differencesHaveValues(record.differences), false)
  assert.equal(differenceSummary(record.differences), "Số lượng giao, Được thêm sau khi niêm phong")

  assert.equal(stepsOf(data, { checked: false })[1].records[0].differences, null)
})

test("danh sách thay đổi: null, không xác định, bị cắt và có giá trị", () => {
  assert.equal(proofDifferences(null), null)
  assert.equal(proofDifferences({ dataResult: "MATCH" }), null)

  const unknown = proofDifferences({ dataResult: "MISMATCH", differences: null })
  assert.equal(unknown.unknown, true)
  assert.match(differenceSummary(unknown), /không xác định/)

  const staff = proofDifferences({
    dataResult: "MISMATCH",
    differencesTruncated: true,
    differences: [
      { subject: "Thịt gà", field: "actualQuantity", label: "Số lượng giao", change: "CHANGED", before: "15 kg", after: "16 kg" },
    ],
  })
  assert.equal(staff.truncated, true)
  assert.equal(staff.sealed, false)
  assert.equal(differencesHaveValues(staff), true)
  assert.deepEqual(staff.items[0], {
    subject: "Thịt gà",
    field: "actualQuantity",
    label: "Số lượng giao",
    change: "CHANGED",
    before: "15 kg",
    after: "16 kg",
  })

  const sealed = proofDifferences({
    dataResult: "MISMATCH",
    differencesSource: "SEALED",
    differences: [{ field: "vehiclePlate", label: "Biển số xe", change: "CHANGED", before: null, after: "99Z-999.99" }],
  })
  assert.equal(sealed.sealed, true)
  assert.equal(unknown.sealed, false)

  const many = proofDifferences({
    differences: ["A", "B", "C", "D", "E"].map(label => ({ label, change: "CHANGED" })),
  })
  assert.equal(differenceSummary(many), "A, B, C và 2 mục khác")
})

test("mỗi trạng thái bằng chứng đều có câu kết luận bằng lời thường", () => {
  for (const code of Object.keys(RECORD_STATES)) {
    assert.ok(PROOF_VERDICTS[code]?.title, `thiếu câu kết luận cho ${code}`)
    assert.doesNotMatch(PROOF_VERDICTS[code].title, /hash|băm/i)
  }
})

const gap = (kind, recordId, reason) => ({ kind, recordId, reason, message: `lý do ${reason}` })

test("BC-08 chặng không có bằng chứng nói lý do: theo chính sách, thiếu, chưa xác định", () => {
  const data = traceData({
    deliveries: [delivery("del-1"), delivery("del-2")],
    batches: [{ cookingBatchId: "b-1", batchCode: "ME-1", completedAt: "2026-12-05T04:00:00.000Z", lots: [] }],
    verification: {
      chainResult: "PARTIALLY_VERIFIED",
      reason: "x",
      coverage: {
        gaps: [
          gap("deliveries", "del-2", "MISSING"),
          gap("cooking-batches", "b-1", "POLICY_OFF"),
          gap("deliveries", "khac-mon", "UNKNOWN"),
        ],
      },
    },
    nodes: [node({ recordId: "del-1" })],
  })
  const steps = stepsOf(data)
  const inspect = steps.find(s => s.id === "step-2")
  // Gap của món khác không lọt vào món đang xem.
  assert.equal(inspect.gaps.length, 1)
  assert.equal(inspect.gaps[0].label, "NCC A · PG-del-2")
  assert.equal(inspect.gaps[0].state.label, "Thiếu bằng chứng Blockchain")
  // Chặng có bằng chứng thì huy hiệu vẫn theo bằng chứng.
  assert.notEqual(inspect.stepState?.label, "Không ghi blockchain")

  const cook = steps.find(s => s.id === "step-3")
  assert.equal(cook.records.length, 0)
  assert.equal(cook.gaps[0].label, "ME-1")
  assert.equal(cook.stepState.label, "Không ghi blockchain")
  assert.equal(cook.stepState.tone, "neutral")
})

test("BC-08 tổng quan: đếm công đoạn không ghi theo chính sách và cả bữa tắt ghi", () => {
  const partial = buildVerificationSummary(
    traceData({
      nodes: [node({ verification: { dataResult: "MATCH" } })],
      verification: {
        chainResult: "PARTIALLY_VERIFIED",
        reason: "x",
        coverage: { gaps: [gap("cooking-batches", "b-1", "POLICY_OFF"), gap("retained-samples", "s-1", "MISSING")] },
      },
    }),
    { checked: true },
  )
  assert.match(partial.detail, /1 công đoạn thiếu bằng chứng/)
  assert.match(partial.detail, /1 công đoạn không ghi blockchain theo chính sách của trường/)

  const off = buildVerificationSummary(
    traceData({
      verification: {
        chainResult: "UNVERIFIABLE",
        reason: "x",
        coverage: { gaps: [gap("deliveries", "del-1", "POLICY_OFF")] },
      },
    }),
  )
  assert.equal(off.headline, "Bữa này không ghi blockchain")
  assert.equal(off.tone, "neutral")
})

test("BC-08 liên kết tới khâu tắt theo chính sách: nhãn trung tính kèm câu giải thích", () => {
  const data = traceData({
    batches: [{ cookingBatchId: "b-1", batchCode: "ME-1", completedAt: "2026-12-15T04:00:00.000Z", lots: [] }],
    nodes: [
      node({
        id: "proof-b1",
        kind: "cooking-batches",
        recordId: "b-1",
        eventType: "COOKING_COMPLETED",
        links: [
          {
            field: "lots.lot-1.deliveryInspectionHash",
            status: "NOT_LINKED",
            sourceState: "NOT_LINKED",
            result: "SOURCE_POLICY_OFF",
            live: true,
          },
        ],
      }),
    ],
  })
  const cook = stepsOf(data, { checked: true }).find(s => s.id === "step-3")
  const link = cook.records[0].links[0]
  assert.equal(link.result, "SOURCE_POLICY_OFF")
  assert.equal(LINK_STATUS_LABELS[link.result].tone, "neutral")
  assert.match(link.sourceNote, /theo chính sách của trường/)
})

test("phiên bản đọc bằng lời thường: bản gốc và điều chỉnh lần N, không còn v2/v3", () => {
  assert.equal(versionLabel(1), "Bản gốc")
  assert.equal(versionLabel(2), "Điều chỉnh lần 1")
  assert.equal(versionLabel(3), "Điều chỉnh lần 2")
  assert.equal(versionLabel(null), null)
  assert.equal(versionLabel(0), null)
  assert.equal(correctionCount(1), 0)
  assert.equal(correctionCount(3), 2)
  assert.equal(correctionCount(undefined), 0)
})

test("một biên bản điều chỉnh hai lần hiện một dòng, các bản trước nằm trong lịch sử", () => {
  const data = traceData({
    deliveries: [delivery("del-1")],
    nodes: [
      node({ id: "v1", version: 1, verificationStatus: "VERIFIED", recordedAt: "2026-12-05T01:00:00.000Z" }),
      node({ id: "v3", version: 3, verificationStatus: "VERIFIED", recordedAt: "2026-12-05T03:00:00.000Z" }),
      node({ id: "v2", version: 2, verificationStatus: "VERIFIED", recordedAt: "2026-12-05T02:00:00.000Z" }),
    ],
  })
  const step2 = stepsOf(data, { checked: true })[1]
  assert.equal(step2.records.length, 1)
  const row = step2.records[0]
  assert.equal(row.id, "v3")
  assert.equal(row.corrections, 2)
  assert.equal(row.versionLabel, "Điều chỉnh lần 2")
  assert.deepEqual(row.history.map((h) => h.id), ["v1", "v2", "v3"])
  assert.deepEqual(row.history.map((h) => h.versionLabel), ["Bản gốc", "Điều chỉnh lần 1", "Điều chỉnh lần 2"])
  // Mỗi mục lịch sử biết bản đang dùng và mở lại được cả danh sách.
  assert.ok(row.history.every((h) => h.latestId === "v3" && h.history === row.history))
})

test("bản cũ bị lệch vẫn lộ ra ở dòng, còn mỗi bản giữ kết luận riêng", () => {
  const data = traceData({
    deliveries: [delivery("del-1")],
    nodes: [
      node({ id: "v1", version: 1, verificationStatus: "MISMATCH" }),
      node({ id: "v2", version: 2, verificationStatus: "VERIFIED" }),
    ],
  })
  const step2 = stepsOf(data, { checked: true })[1]
  const row = step2.records[0]
  assert.equal(row.stateCode, "MISMATCH")
  assert.equal(step2.stepStateCode, "MISMATCH")
  assert.equal(row.history.find((h) => h.id === "v2").stateCode, "VERIFIED")
  assert.equal(row.history.find((h) => h.id === "v1").stateCode, "MISMATCH")
})

test("bản ghi chỉ có một phiên bản không có lịch sử, và biên bản khác nhau không bị gộp", () => {
  const data = traceData({
    deliveries: [delivery("del-1"), delivery("del-2")],
    nodes: [
      node({ id: "a", recordId: "del-1", version: 1 }),
      node({ id: "b", recordId: "del-2", version: 1 }),
    ],
  })
  const rows = stepsOf(data, { checked: true })[1].records
  assert.equal(rows.length, 2)
  assert.ok(rows.every((r) => r.history.length === 0 && r.corrections === 0))
})

test("chặng 5 liệt kê danh sách lớp và trạng thái phát không kèm số suất", () => {
  const data = traceData()
  data.dishes[0].process.deliver = {
    distributed: true,
    firstDistributedAt: "2026-12-05T04:10:00.000Z",
    classes: [
      { classId: "c-2a", className: "2A", status: "DISTRIBUTED", distributedAt: "2026-12-05T04:10:00.000Z" },
      { classId: "c-2b", className: "Lớp 2B", status: "ALLOCATED", distributedAt: null },
    ],
  }
  const step5 = stepsOf(data, { checked: true }).find((s) => s.id === "step-5")
  assert.ok(step5.badges.includes("2 lớp"))
  assert.equal(step5.classes.length, 2)
  assert.match(step5.classes[0].label, /^Lớp 2A · Đã phát/)
  assert.equal(step5.classes[1].label, "Lớp 2B · Đã phân bổ")
})

// Hai món trong một bữa: cơm dùng phiếu giao del-rice, bò dùng del-beef.
function twoDishMeal({ beefNode = {}, chain = "INTEGRITY_VIOLATION", gaps = [] } = {}) {
  const data = traceData({
    nodes: [
      node({ id: "p-rice", recordId: "del-rice", verification: { dataResult: "MATCH" } }),
      node({ id: "p-beef", recordId: "del-beef", verification: { dataResult: "MISMATCH" }, ...beefNode }),
      node({
        id: "p-dist",
        kind: "meal-distributions",
        recordId: "alloc-1",
        eventType: "MEAL_DISTRIBUTED",
        verification: { dataResult: "MATCH" },
      }),
    ],
    verification: {
      chainResult: chain,
      reason: "2 bằng chứng không khớp blockchain",
      linkIntegrity: { ok: 1, broken: 0, notLinked: 0, unverifiable: 0 },
      coverage: { proofs: 3, anchored: 3, pending: [], missing: [], gaps },
      corrections: [],
    },
  })
  data.dishes = [
    { dishId: "rice", dishName: "Cơm trắng", suppliers: [{ id: "s1", name: "NCC Gạo", deliveries: [delivery("del-rice")] }], batches: [], process: { deliver: {} } },
    { dishId: "beef", dishName: "Bò xào hành tây", suppliers: [{ id: "s2", name: "NCC Thịt", deliveries: [delivery("del-beef")] }], batches: [], process: { deliver: {} } },
  ]
  return data
}

test("khung tổng chỉ nói về món đang xem; sai lệch ở món khác được nhắc riêng", () => {
  const data = twoDishMeal()
  const rice = buildVerificationSummary(data, { checked: true, dish: data.dishes[0], dishes: data.dishes })
  assert.equal(rice.tone, "success")
  assert.equal(rice.headline, "Toàn bộ chuỗi khớp Blockchain")
  assert.equal(rice.counts.mismatched, 0)
  assert.equal(rice.total, 2)
  assert.deepEqual(rice.otherDishes, [{ dishId: "beef", dishName: "Bò xào hành tây" }])

  const beef = buildVerificationSummary(data, { checked: true, dish: data.dishes[1], dishes: data.dishes })
  assert.equal(beef.tone, "error")
  assert.equal(beef.headline, "Phát hiện sai lệch dữ liệu")
  assert.equal(beef.counts.mismatched, 1)
  assert.deepEqual(beef.otherDishes, [])

  // Không truyền món: giữ kết quả của cả bữa như trước.
  const meal = buildVerificationSummary(data, { checked: true })
  assert.equal(meal.tone, "error")
  assert.equal(meal.counts.mismatched, 1)
})

test("món đang xem có liên kết đứt thì vẫn đỏ, dù dữ liệu từng bước khớp", () => {
  const data = twoDishMeal({
    beefNode: { verification: { dataResult: "MATCH" }, links: [{ field: "declarationHash", result: "WRONG_SOURCE", live: true }] },
  })
  const beef = buildVerificationSummary(data, { checked: true, dish: data.dishes[1], dishes: data.dishes })
  assert.equal(beef.tone, "error")
  assert.match(beef.headline, /liên kết/)
  const rice = buildVerificationSummary(data, { checked: true, dish: data.dishes[0], dishes: data.dishes })
  assert.equal(rice.tone, "success")
  assert.equal(rice.otherDishes.length, 1)
})

test("sai lệch không chỉ ra được bằng chứng nào thì giữ kết quả cả bữa, không giấu", () => {
  const data = twoDishMeal({ beefNode: { verification: { dataResult: "MATCH" } } })
  const rice = buildVerificationSummary(data, { checked: true, dish: data.dishes[0], dishes: data.dishes })
  assert.equal(rice.tone, "error")
  assert.match(rice.detail, /2 bằng chứng không khớp/)
})

test("món sạch nhưng còn công đoạn thiếu thì không nói toàn bộ khớp", () => {
  const data = twoDishMeal({ gaps: [{ kind: "deliveries", recordId: "del-rice", reason: "MISSING", message: "thiếu" }] })
  const rice = buildVerificationSummary(data, { checked: true, dish: data.dishes[0], dishes: data.dishes })
  assert.equal(rice.tone, "success")
  assert.equal(rice.headline, "Các bằng chứng đã kiểm đều khớp")
  assert.match(rice.detail, /thiếu bằng chứng/)
})

test("chưa kiểm chứng xong thì không nhắc món khác", () => {
  const data = twoDishMeal()
  const rice = buildVerificationSummary(data, { checking: true, dish: data.dishes[0], dishes: data.dishes })
  assert.deepEqual(rice.otherDishes, [])
})
