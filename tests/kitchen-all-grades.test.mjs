import assert from "node:assert/strict"
import { test } from "node:test"
import { splitRoundBatches, mergePendingByDish } from "../src/pages/SCHOOL/KitchenCooking/CreateBatch/roundBatches.js"
import { withDishLotNumbers } from "../src/pages/SCHOOL/KitchenCooking/CreateBatch/batchLabel.js"

// Hai khối cùng món "Thịt kho tàu": mỗi khối có thực đơn (ngày thực đơn) và lô nấu riêng trên DB,
// nhưng bếp nấu theo món nên giao diện không chia theo khối.
const dish = (menuDayId, portionStandard = 10) => ({ id: `${menuDayId}-pork`, dishId: "pork", menuDayId, name: "Thịt kho tàu", mealType: "lunch", portionStandard, unfinalizedClasses: [] })
const batch = (id, menuDayId, status = "CONFIRMED") => ({ id, menuDayId, status, mealType: "lunch", dishId: "pork", batchDishIds: ["pork"] })

test("lô của khối này không che món đang chờ của khối khác", () => {
  const { pending, batches } = splitRoundBatches([batch("b1", "day-g1")], [dish("day-g1"), dish("day-g2")])
  assert.deepEqual(batches.map((b) => b.id), ["b1"])
  assert.deepEqual(pending.map((d) => d.menuDayId), ["day-g2"])
  assert.equal(pending[0].waitReason, "Chưa có lô, chờ nhập Đợt 1")
})

test("cùng món ở nhiều khối gộp thành một thẻ, cộng suất, không ghi tên khối", () => {
  const { pending } = splitRoundBatches([batch("w", "day-g2", "PENDING_APPROVAL")], [dish("day-g1", 30), dish("day-g2", 20)])
  const merged = mergePendingByDish(pending)
  assert.equal(merged.length, 1)
  assert.equal(merged[0].name, "Thịt kho tàu")
  assert.equal(merged[0].portionStandard, 50)
  assert.equal(merged[0].waitReason, "Chưa có lô, chờ nhập Đợt 1")
})

test("số lô đếm theo món trong ngày, không tách theo khối", () => {
  const numbered = withDishLotNumbers([batch("a", "day-g1"), batch("b", "day-g2")])
  assert.deepEqual(numbered.map((b) => b.lotNumber).sort(), [1, 2])
})
