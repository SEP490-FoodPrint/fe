import assert from "node:assert/strict"
import { test } from "node:test"
import {
  LOOKUP_NOT_FOUND_MESSAGE, failedChecks, formatDateTime, groupRelated, isLookupHash, lookupResult, normalizeHash,
} from "../src/services/BlockchainProofService/lookupAdapter.js"
import {
  SEARCH_TYPES, formatDay, impactRows, isCodeSearch, mealLabel, traceCandidates, traceResult,
} from "../src/services/BlockchainProofService/traceAdapter.js"
import { apiLookupProof, apiTrace, apiTraceSearch } from "../src/services/BlockchainProofService/urls.js"

const hash = char => `0x${char.repeat(64)}`

const response = (extra = {}) => ({
  verdict: "MATCH",
  matchedBy: "TRANSACTION_HASH",
  chainRecordId: hash("c"),
  proof: {
    id: "00000000-0000-4000-8000-000000000001",
    kind: "deliveries",
    version: 1,
    eventType: "DELIVERY_INSPECTED",
    dataHash: hash("a"),
    transactionStatus: "CONFIRMED",
    transactionHash: hash("b"),
    blockNumber: "7",
    networkName: "sepolia",
    contractAddress: "0xRegistry",
    explorerUrl: `https://sepolia.etherscan.io/tx/${hash("b")}`,
    recordedAt: "2026-12-01T08:00:00.000Z",
  },
  checks: [
    { key: "snapshot", status: "PASS", message: "ok" },
    { key: "chain", status: "FAIL", message: "khác" },
    { key: "transaction", status: "WHATEVER", message: null },
  ],
  summary: {
    title: "Kiểm nhận đơn giao hàng DL-1",
    subtitle: "NCC A → Trường B",
    facts: [
      { label: "Biển số xe", value: "29A-12345", format: "text" },
      { label: "Nhận lúc", value: "2026-12-01T01:20:00.000Z", format: "datetime" },
    ],
    overview: "2 mặt hàng · 1 đã dùng · 1 chưa dùng",
    sections: [{ title: "Mặt hàng và lô", rows: [
      { primary: "Rau muống", secondary: "12.5 kg", children: [{ primary: "Lô L-1", secondary: "12.5 kg · HSD 05/12/2026" }, { secondary: "x" }], usedBy: ["Canh bí · mẻ B-9 · Bữa trưa 18/11/2026", ""] },
      { primary: "Hạt sen — 1 kg", secondary: "Lô L-2", usedBy: [] },
      { primary: "Khác", secondary: null },
    ] }],
  },
  related: [
    { relation: "DOWNSTREAM", kind: "retained-samples", eventType: "SAMPLE_STORED", version: 1, title: "Lưu mẫu", transactionStatus: "CONFIRMED", transactionHash: hash("d"), recordedAt: null },
    { relation: "UPSTREAM", kind: "delivery-declarations", eventType: "DELIVERY_DECLARED", version: 1, title: "Khai báo", transactionStatus: "PREPARED", transactionHash: null, recordedAt: null },
  ],
  ...extra,
})

test("a pasted hash is trimmed and must be 0x plus 64 hex digits", () => {
  assert.equal(normalizeHash(`  ${hash("a")}\n`), hash("a"))
  assert.equal(normalizeHash(null), "")
  assert.equal(isLookupHash(hash("a")), true)
  assert.equal(isLookupHash(` ${hash("F")} `), true)
  for (const bad of ["", "0x", hash("a").slice(0, -1), hash("a") + "0", `0x${"g".repeat(64)}`, hash("a").replace("0x", "")])
    assert.equal(isLookupHash(bad), false, bad)
})

test("only the backend's own message means a hash is unknown", () => {
  assert.equal(LOOKUP_NOT_FOUND_MESSAGE, "Không tìm thấy mã này trong hệ thống")
})

test("the lookup URL is the blockchain-proofs lookup endpoint", () => {
  assert.equal(apiLookupProof, "/blockchain-proofs/lookup")
})

test("a lookup response becomes plain labels, formatted times and safe defaults", () => {
  const result = lookupResult(response())
  assert.equal(result.verdict, "MATCH")
  assert.equal(result.proof.eventLabel, "Chốt biên bản kiểm nhận")
  assert.equal(result.proof.blockNumber, "7")
  assert.deepEqual(result.checks.map(item => [item.label, item.status]), [
    ["Dữ liệu lưu trong hệ thống", "PASS"],
    ["Mã băm trên blockchain", "FAIL"],
    ["Giao dịch trên blockchain", "SKIPPED"],
  ])
  assert.equal(result.checks[2].message, "")
  assert.equal(result.summary.facts[0].value, "29A-12345")
  assert.match(result.summary.facts[1].value, /^\d{2}:\d{2} · \d{2}\/\d{2}\/\d{4}$/)
  assert.equal(result.summary.sections[0].rows[1].secondary, "Lô L-2")
  assert.deepEqual(result.summary.sections[0].rows[0].children, [
    { primary: "Lô L-1", secondary: "12.5 kg · HSD 05/12/2026" },
    { primary: "—", secondary: "x" },
  ])
  assert.deepEqual(result.summary.sections[0].rows[2].children, [])
  assert.equal(result.summary.overview, "2 mặt hàng · 1 đã dùng · 1 chưa dùng")
  // usedBy: places kept (blanks dropped), [] means not used yet, absent means not looked up
  assert.deepEqual(result.summary.sections[0].rows.map(row => row.usedBy), [["Canh bí · mẻ B-9 · Bữa trưa 18/11/2026"], [], null])
  assert.deepEqual(failedChecks(result.checks).map(item => item.key), ["chain"])
})

test("a malformed lookup response is an error, never half a page", () => {
  for (const bad of [null, {}, response({ verdict: "NOPE" }), response({ summary: null }), response({ proof: {} })])
    assert.throws(() => lookupResult(bad), /không hợp lệ/)
})

test("related steps read before, same record, after, and empty groups are dropped", () => {
  const groups = groupRelated(lookupResult(response()).related)
  assert.deepEqual(groups.map(group => [group.label, group.items.length]), [
    ["Bước trước", 1],
    ["Bước sau", 1],
  ])
  assert.equal(groups[0].items[0].transactionHash, null)
  assert.equal(groups[0].items[0].statusLabel, "Đang chờ ghi")
  assert.equal(groups[1].items[0].transactionHash, hash("d"))
  assert.deepEqual(groupRelated([]), [])
})

test("formatDateTime shows a dash for an empty or broken time", () => {
  assert.equal(formatDateTime(null), "—")
  assert.equal(formatDateTime("not a date"), "—")
})

// ---- Điều tra truy xuất ngược (be/specs/reverse-trace-graph) ----

const traceResponse = (extra = {}) => ({
  root: { nodeType: "lot", id: "lot-1", label: "Lô L1 · Thịt gà" },
  upstream: {
    suppliers: [
      {
        id: "sup-1",
        name: "NCC A",
        deliveries: [
          {
            id: "del-1",
            deliveryNo: "DL-1",
            status: "RECEIVED",
            receivedAt: "2026-11-15T01:00:00.000Z",
            lots: [{ id: "lot-1", lotCode: "L1", ingredientName: "Thịt gà" }],
          },
        ],
      },
    ],
  },
  downstream: {
    batches: [
      {
        id: "batch-1",
        batchCode: "B-1",
        status: "COMPLETED",
        completedAt: "2026-11-15T03:00:00.000Z",
        serviceDate: "2026-11-15",
        mealType: "LUNCH",
        mealName: "Bữa trưa",
        dishes: ["Gà kho"],
        lotIds: ["lot-1"],
        samples: [{ id: "sam-1", dishName: "Gà kho", status: "STORED", sampledAt: "2026-11-15T04:00:00.000Z", disposedAt: null }],
        classes: [
          { classId: "c1", className: "3A", dishName: "Gà kho", portions: 8, status: "DISTRIBUTED", distributedAt: "2026-11-15T05:00:00.000Z", date: "2026-11-15", mealType: "LUNCH" },
        ],
      },
    ],
    seasoningMeals: [{ date: "2026-11-16", mealType: "LUNCH", mealName: null }],
  },
  proofs: [
    {
      id: "p1", kind: "deliveries", recordId: "del-1", version: 1, eventType: "DELIVERY_INSPECTED",
      dataHash: hash("a"), transactionStatus: "CONFIRMED", transactionHash: hash("b"), blockNumber: "7",
      networkName: "sepolia", explorerUrl: `https://sepolia.etherscan.io/tx/${hash("b")}`,
      recordedAt: "2026-11-15T02:00:00.000Z", verificationStatus: "VERIFIED", verificationResult: null,
      verifiedAt: "2026-12-07T00:00:00.000Z",
      links: [{ field: "declarationHash", status: "MATCH", sourceState: "CONFIRMED" }],
    },
  ],
  impact: {
    suppliers: 1, deliveries: 1, lots: 1, batches: 1, dishes: 2, samples: 1, classes: 2, allocations: 2,
    portionsByDish: [{ dish: "Gà kho", portions: 32 }, { dish: "Canh cải", portions: 30 }],
    meals: [{ date: "2026-11-15", mealType: "LUNCH", mealName: "Bữa trưa" }],
    seasoningMeals: [{ date: "2026-11-16", mealType: "LUNCH", mealName: null }],
    truncated: false,
  },
  truncated: [],
  verification: null,
  ...extra,
})

void test("đường dẫn trace chỉ nhận loại bản ghi backend hiểu", () => {
  assert.equal(apiTraceSearch, "/blockchain-proofs/trace/search")
  assert.equal(apiTrace("lot", "lot-1"), "/blockchain-proofs/trace/lot/lot-1")
  assert.equal(apiTrace("cooking-batch", "a b"), "/blockchain-proofs/trace/cooking-batch/a%20b")
  assert.throws(() => apiTrace("menu", "x"), /không hợp lệ/)
})

void test("danh sách điểm vào giữ nhãn đọc được, bỏ dòng thiếu id", () => {
  const items = traceCandidates([
    { nodeType: "delivery", id: "del-1", title: "Phiếu giao DL-1", subtitle: "NCC A", date: "2026-11-15T01:00:00.000Z" },
    { nodeType: "lot", id: null, title: "Lô" },
    { nodeType: "sample", id: "sam-1", title: null, subtitle: null, date: null },
  ])
  assert.equal(items.length, 2)
  assert.equal(items[0].title, "Phiếu giao DL-1")
  assert.ok(items[0].dateText.includes("15/11/2026"))
  assert.equal(items[1].title, "Mẫu lưu")
  assert.equal(items[1].dateText, null)
})

void test("cây truy xuất giữ cả hai hướng và số suất theo từng món", () => {
  const result = traceResult(traceResponse())
  assert.equal(result.root.typeLabel, "Lô nguyên liệu")
  assert.equal(result.suppliers[0].deliveries[0].lots[0].lotCode, "L1")
  assert.deepEqual(result.batches[0].dishes, ["Gà kho"])
  assert.equal(result.batches[0].classes[0].portions, 8)
  assert.equal(result.seasoningMeals[0].date, "2026-11-16")
  // Suất của từng món đứng riêng: cộng lại sẽ nói quá số trẻ đã ăn lô này.
  assert.deepEqual(result.impact.portionsByDish, [
    { dish: "Gà kho", portions: 32 },
    { dish: "Canh cải", portions: 30 },
  ])
  // Chỉ những mục có số mới hiện, và bữa không có tên vẫn đọc được.
  assert.deepEqual(impactRows(result.impact).map(row => row.key), [
    "suppliers", "deliveries", "lots", "batches", "dishes", "samples", "classes", "allocations",
  ])
  assert.equal(mealLabel(result.seasoningMeals[0]), "Bữa trưa")
  assert.equal(mealLabel({ mealType: "LUNCH", mealName: "Bữa chính" }), "Bữa chính (Bữa trưa)")
  assert.equal(formatDay("2026-11-15"), "15/11/2026")
  assert.equal(formatDay(null), "—")
  assert.throws(() => traceResult({ root: {} }), /không hợp lệ/)
})

void test("dữ liệu bị cắt được nói ra kèm tổng thật, không im lặng", () => {
  const cut = traceResult(traceResponse({ truncated: [{ layer: "lots", total: 900 }, { layer: "allocations", total: 0 }] }))
  assert.match(cut.truncationNote, /lô nguyên liệu: 900/)
  assert.ok(!cut.truncationNote.includes("allocations"))
  assert.equal(traceResult(traceResponse()).truncationNote, null)
})

void test("câu kết luận kiểm chứng nêu sai lệch trước, và chỉ có sau khi bấm kiểm", () => {
  assert.equal(traceResult(traceResponse()).verificationNote, null)

  const ok = traceResult(traceResponse({ verification: { verifiedCount: 1, truncated: false } }))
  assert.equal(ok.verificationNote.tone, "success")
  assert.match(ok.verificationNote.text, /tất cả đều khớp/)

  const bad = traceResponse({ verification: { verifiedCount: 1, truncated: false } })
  bad.proofs[0].verificationStatus = "MISMATCH"
  const mismatch = traceResult(bad)
  assert.equal(mismatch.verificationNote.tone, "error")
  assert.match(mismatch.verificationNote.text, /không khớp blockchain/)

  const rpc = traceResponse({ verification: { verifiedCount: 1, truncated: true } })
  rpc.proofs[0].verificationStatus = "FAILED"
  const failed = traceResult(rpc)
  assert.equal(failed.verificationNote.tone, "warning")
  assert.match(failed.verificationNote.text, /không phải dấu hiệu dữ liệu bị sửa/)

  const capped = traceResult(traceResponse({ verification: { verifiedCount: 2, truncated: true } }))
  assert.match(capped.verificationNote.text, /vượt giới hạn mỗi lượt/)
})

void test("ô tìm kiếm có đủ bốn loại mã, chỉ mã giao dịch không phải mã nghiệp vụ", () => {
  assert.deepEqual(SEARCH_TYPES.map(item => item.key), ["hash", "delivery", "lot", "cooking-batch"])
  assert.equal(isCodeSearch("hash"), false)
  assert.equal(isCodeSearch("lot"), true)
  assert.equal(isCodeSearch("menu"), false)
})
