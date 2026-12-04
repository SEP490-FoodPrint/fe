import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"

// Tồn kho đồ lưu kho = tổng availableQuantity các lô, làm tròn 3 chữ số thập phân
const RICE = "00000000-0000-4000-8000-000000002101"
const SALT = "00000000-0000-4000-8000-000000002102"

let server
let adapter

before(async () => {
  server = await createServer({
    cacheDir: "/tmp/foodprint-warehouse-stock-rounding-tests-vite",
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, entries: [] },
    appType: "custom",
  })
  adapter = await server.ssrLoadModule("/src/services/WarehouseService/adapter.js")
})

after(async () => {
  await server?.close()
})

const entries = [
  { ingredientId: RICE, handlingType: "DRY_STOCK", status: "ACTIVE" },
  { ingredientId: SALT, handlingType: "DRY_STOCK", status: "ACTIVE" },
]

test("tồn kho không bị lẻ do cộng số thực (3.3 + 5.6 = 8.9)", () => {
  const lots = [
    { ingredientId: RICE, ingredientName: "Gạo", unit: "kg", status: "AVAILABLE", availableQuantity: "3.3" },
    { ingredientId: RICE, ingredientName: "Gạo", unit: "kg", status: "RELEASED", availableQuantity: "5.6" },
    { ingredientId: RICE, ingredientName: "Gạo", unit: "kg", status: "EXPIRED", availableQuantity: "1.25" },
  ]
  const catalog = [{ id: RICE, name: "Gạo", defaultUnit: "kg" }]
  const { items: [rice] } = adapter.buildWarehouseInventory(lots, catalog, [], entries)
  assert.equal(rice.currentStock, 8.9)
})

test("mặt hàng có lô nhưng ngoài danh mục cũng làm tròn 3 chữ số", () => {
  const lots = [
    { ingredientId: SALT, ingredientName: "Muối", unit: "kg", status: "AVAILABLE", availableQuantity: "0.1" },
    { ingredientId: SALT, ingredientName: "Muối", unit: "kg", status: "AVAILABLE", availableQuantity: "0.2" },
    { ingredientId: SALT, ingredientName: "Muối", unit: "kg", status: "AVAILABLE", availableQuantity: "0.125" },
  ]
  const { items: [salt] } = adapter.buildWarehouseInventory(lots, [], [], entries)
  assert.equal(salt.currentStock, 0.425)
})
