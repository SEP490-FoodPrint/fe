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
    cacheDir: "/tmp/foodprint-warehouse-inventory-tests-vite",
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

test("ngưỡng an toàn mặc định ≈ lượng dùng 2 tuần, theo tên khi đơn vị là kg/lít", () => {
  const ids = Array.from({ length: 6 }, (_, i) => `00000000-0000-4000-8000-00000000220${i}`)
  const catalog = [
    { id: ids[0], name: "Gạo tẻ", defaultUnit: "kg" },
    { id: ids[1], name: "Nước mắm truyền thống", defaultUnit: "lít" },
    { id: ids[2], name: "Muối tinh i-ốt", defaultUnit: "kg" },
    { id: ids[3], name: "Bột năng", defaultUnit: "kg" },
    { id: ids[4], name: "Gạo nếp", defaultUnit: "gói" },
    { id: ids[5], name: "Sữa hộp", defaultUnit: "thùng" },
  ]
  const dryEntries = ids.map(ingredientId => ({ ingredientId, handlingType: "DRY_STOCK", status: "ACTIVE" }))
  const { items } = adapter.buildWarehouseInventory([], catalog, [], dryEntries)
  assert.deepEqual(items.map(it => it.safetyStock), [1500, 150, 50, 30, 30, 10])
})

test("ngưỡng an toàn từ danh mục (nếu có) vẫn được ưu tiên", () => {
  const catalog = [{ id: RICE, name: "Gạo", defaultUnit: "kg", safetyStock: 400 }]
  const { items: [rice] } = adapter.buildWarehouseInventory([], catalog, [], entries)
  assert.equal(rice.safetyStock, 400)
})

test("sức chứa tối đa mặc định = 2 × ngưỡng an toàn (≈ 4 tuần dùng)", () => {
  const catalog = [{ id: RICE, name: "Gạo tẻ", defaultUnit: "kg" }]
  const { items: [rice] } = adapter.buildWarehouseInventory([], catalog, [], entries)
  assert.equal(rice.maxCapacity, 3000)
})
