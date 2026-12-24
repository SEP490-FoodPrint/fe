import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"

// roundBatches.js import theo alias "src/..." nên nạp qua Vite (node thuần không hiểu alias).
let server
let splitRoundBatches
let mergePendingByDish

before(async () => {
  server = await createServer({
    cacheDir: "/tmp/foodprint-round-wait-reason-tests-vite",
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, entries: [] },
    appType: "custom",
  })
  ;({ splitRoundBatches, mergePendingByDish } = await server.ssrLoadModule("/src/pages/SCHOOL/KitchenCooking/CreateBatch/roundBatches.js"))
})

after(async () => {
  await server?.close()
})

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

test("bữa đã có lô của món khác mà món này chưa có lô: chờ nhập Đợt 2 (vd. món riêng cho nhóm dị ứng)", () => {
  const shrimp = { id: "shrimp", dishId: "shrimp", name: "Nui nấu tôm", mealType: "lunch" }
  const allergyDish = { id: "pork", dishId: "pork", name: "Thịt kho tàu", mealType: "lunch" }
  const shrimpBatch = { id: "b1", status: "CONFIRMED", mealType: "lunch", dishId: "shrimp" }
  const { pending } = splitRoundBatches([shrimpBatch], [shrimp, allergyDish])
  const reason = pending.find((dish) => dish.dishId === "pork")?.waitReason
  assert.equal(reason, "Chưa có lô, chờ nhập Đợt 2")
  // Bữa khác chưa có lô nào: vẫn chờ Đợt 1.
  const snack = { id: "cake", dishId: "cake", name: "Bánh", mealType: "afternoon" }
  assert.equal(
    splitRoundBatches([shrimpBatch], [snack]).pending[0]?.waitReason,
    "Chưa có lô, chờ nhập Đợt 1",
  )
})

test("món dị ứng có ở thực đơn hai khối, chỉ một khối có mẻ: thẻ gộp nấu được", () => {
  const pork = (menuDayId, portionStandard) => ({
    id: `${menuDayId}-pork`, dishId: "pork", name: "Thịt kho tàu", mealType: "lunch", menuDayId, portionStandard,
  })
  const porkBatch = { id: "b2", status: "CONFIRMED", cookingStartedAt: null, mealType: "lunch", dishId: "pork", menuDayIds: ["g45"] }
  const shrimpBatch = { id: "b1", status: "CONFIRMED", cookingStartedAt: null, mealType: "lunch", dishId: "shrimp", menuDayIds: ["g13", "g45"] }
  const { pending } = splitRoundBatches([shrimpBatch, porkBatch], [pork("g13", 0), pork("g45", 1)])
  const [card] = mergePendingByDish(pending)
  assert.equal(card.portionStandard, 1)
  assert.deepEqual(card.readyBatchIds, ["b2"])
  assert.equal(card.waitReason, undefined)
  // Thứ tự khối đảo lại vẫn vậy.
  const [reversed] = mergePendingByDish([...pending].reverse())
  assert.equal(reversed.waitReason, undefined)
})

test("món dị ứng chưa có mẻ ở khối nào: thẻ gộp vẫn chờ Đợt 2", () => {
  const pork = (menuDayId) => ({ id: `${menuDayId}-pork`, dishId: "pork", mealType: "lunch", menuDayId, portionStandard: 0 })
  const shrimpBatch = { id: "b1", status: "CONFIRMED", mealType: "lunch", dishId: "shrimp" }
  const { pending } = splitRoundBatches([shrimpBatch], [pork("g13"), pork("g45")])
  assert.equal(mergePendingByDish(pending)[0].waitReason, "Chưa có lô, chờ nhập Đợt 2")
})

test("khối cần món còn chờ thì thẻ gộp vẫn chặn dù khối kia đã sẵn sàng", () => {
  const merged = mergePendingByDish([
    { id: "a", dishId: "soup", mealType: "lunch", menuDayId: "g13", portionStandard: 300, readyBatchIds: ["b1"] },
    { id: "b", dishId: "soup", mealType: "lunch", menuDayId: "g45", portionStandard: 350, waitingBatchCount: 1, waitReason: "Chờ kho duyệt lô" },
  ])
  assert.equal(merged[0].waitReason, "Chờ kho duyệt lô")
})

test("món dị ứng 0 suất ở khối không có học sinh dị ứng, lớp đã chốt: không còn ở Danh sách món", () => {
  const pork = (menuDayId, portionStandard, unfinalizedClasses = []) => ({
    id: `${menuDayId}-pork`, dishId: "pork", mealType: "lunch", menuDayId, portionStandard, unfinalizedClasses,
  })
  const cooked = { id: "b2", status: "COMPLETED", cookingStartedAt: "2026-12-21T01:00:00Z", mealType: "lunch", dishId: "pork", menuDayIds: ["g13"] }
  // Khối 1-3 đã nấu xong mẻ 1 suất; Khối 4-5 0 suất, đã chốt: không còn thẻ chờ.
  assert.equal(splitRoundBatches([cooked], [pork("g13", 1), pork("g45", 0)]).pending.length, 0)
  // Chưa chốt hết lớp: vẫn giữ để chờ.
  assert.equal(splitRoundBatches([cooked], [pork("g45", 0, ["4A"])]).pending.length, 1)
  // Học sinh dị ứng vắng (mọi khối 0 suất, đã chốt, không có mẻ): không có gì để nấu.
  assert.equal(splitRoundBatches([], [pork("g13", 0), pork("g45", 0)]).pending.length, 0)
})
