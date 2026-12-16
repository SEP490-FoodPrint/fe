import assert from "node:assert/strict"
import { test } from "node:test"
import { formatValue, summarizeChange } from "../src/pages/SCHOOL/RecordCorrections/correctionFormat.js"
import { chainScopeNote } from "../src/services/BlockchainProofService/verification.js"
import { verificationNote } from "../src/services/BlockchainProofService/traceAdapter.js"

test("formatValue preserves driver phone numbers without decimal dots or dropped leading zeros", () => {
  assert.equal(formatValue("0912345678", null, "driverPhone"), "0912345678")
  assert.equal(formatValue("0912345678", null), "0912345678")
  assert.equal(
    summarizeChange({
      label: "FP-DE-00001",
      field: "driverPhone",
      fieldLabel: "SĐT tài xế",
      from: "0912345678",
      to: "0987654321",
      unit: null,
    }),
    "FP-DE-00001 · SĐT tài xế: 0912345678 → 0987654321",
  )
  assert.equal(formatValue("1500", "g", "quantity"), "1.500 g")
  assert.equal(formatValue("2026-12-10", null, "manufactureDate"), "10/12/2026")
})

test("verificationNote avoids double periods when scope reason ends with a sentence period", () => {
  const scope = {
    chainResult: "INTEGRITY_VIOLATION",
    reason: "Phát hiện 1 sai lệch.",
    dataIntegrity: { mismatch: 1, invalidProof: 0 },
    linkIntegrity: { broken: 0 },
  }
  const scopeNote = chainScopeNote(scope)
  assert.equal(scopeNote.text, "Phát hiện 1 sai lệch. Hãy báo quản trị viên trước khi kết luận.")
  const note = verificationNote({ verification: { verifiedCount: 4, truncated: false, scope }, proofs: [] })
  assert.equal(note.text.includes(".."), false)
  assert.equal(
    note.text,
    "Phát hiện 1 sai lệch. Hãy báo quản trị viên trước khi kết luận. Đã kiểm 4 bằng chứng.",
  )
})
