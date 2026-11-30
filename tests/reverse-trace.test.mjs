import assert from "node:assert/strict"
import { test } from "node:test"
import {
  LOOKUP_NOT_FOUND_MESSAGE, failedChecks, formatDateTime, groupRelated, isLookupHash, lookupResult, normalizeHash,
} from "../src/services/BlockchainProofService/lookupAdapter.js"
import { apiLookupProof } from "../src/services/BlockchainProofService/urls.js"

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
