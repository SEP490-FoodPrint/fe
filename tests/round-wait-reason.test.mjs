import assert from "node:assert/strict"
import { test } from "node:test"
import { splitRoundBatches } from "../src/pages/SCHOOL/KitchenCooking/CreateBatch/roundBatches.js"

const soup = { id: "soup", dishId: "soup", name: "Canh chua", mealType: "lunch" }
const batch = (status) => ({ id: status, status, mealType: "lunch", dishId: "soup" })

test("món chưa có lô chính thức hiện lý do chờ ngắn", () => {
  const reason = (batches) => splitRoundBatches(batches, [soup]).pending[0]?.waitReason
  assert.equal(reason([]), "Chưa có lô, chờ nhập Đợt 1")
  assert.equal(reason([batch("PENDING_APPROVAL")]), "Chờ kho duyệt lô")
  assert.equal(reason([batch("ROUND1_APPROVED")]), "Chờ chốt sau Đợt 2")
})

test("món đã có lô chính thức không còn trong danh sách chờ", () => {
  const { batches, pending } = splitRoundBatches([batch("CONFIRMED")], [soup])
  assert.equal(batches.length, 1)
  assert.equal(pending.length, 0)
})
