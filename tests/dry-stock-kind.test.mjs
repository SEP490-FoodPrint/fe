import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"

// TASK-13: tách đồ lưu kho thành "Gia vị" / "Đồ khô" (TC-F1..TC-F3)
const RICE = "00000000-0000-4000-8000-000000001301"
const SALT = "00000000-0000-4000-8000-000000001302"
const GREENS = "00000000-0000-4000-8000-000000001303"

let server
let handling
let dishOptions

before(async () => {
  server = await createServer({
    cacheDir: "/tmp/foodprint-dry-stock-kind-tests-vite",
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, entries: [] },
    appType: "custom",
  })
  handling = await server.ssrLoadModule("/src/lib/ingredientHandling.js")
  dishOptions = await server.ssrLoadModule("/src/lib/dishIngredientOptions.js")
})

after(async () => {
  await server?.close()
})

test("TC-F1: chọn loại trong form hồ sơ gửi đúng handlingType + dryStockKind", () => {
  const form = {
    [SALT]: "DRY_STOCK:SEASONING",
    [RICE]: "DRY_STOCK:DRY_GOODS",
    [GREENS]: "DIRECT_USE",
  }
  assert.deepEqual(handling.contractItems([SALT, RICE, GREENS], form), [
    { ingredientId: SALT, handlingType: "DRY_STOCK", dryStockKind: "SEASONING" },
    { ingredientId: RICE, handlingType: "DRY_STOCK", dryStockKind: "DRY_GOODS" },
    { ingredientId: GREENS, handlingType: "DIRECT_USE", dryStockKind: null },
  ])
  // Đọc lại từ dòng hợp đồng BE; dòng DRY_STOCK cũ chưa có loại con phải chọn lại trước khi lưu
  const map = handling.toHandlingMap([
    { ingredientId: SALT, handlingType: "DRY_STOCK", dryStockKind: "SEASONING" },
    { ingredientId: GREENS, handlingType: "DIRECT_USE", dryStockKind: null },
    { ingredientId: RICE, handlingType: "DRY_STOCK", dryStockKind: null },
  ])
  assert.deepEqual(map, {
    [SALT]: "DRY_STOCK:SEASONING",
    [GREENS]: "DIRECT_USE",
    [RICE]: "",
  })
  assert.deepEqual(handling.missingHandling([SALT, GREENS, RICE], map), [RICE])
})

test("TC-F1: đổi loại ở bảng nguyên liệu NCC gửi body { ingredientId, handlingType, dryStockKind }", () => {
  const items = [
    { ingredientId: RICE, name: "Gạo tẻ", handlingType: "DRY_STOCK", dryStockKind: "DRY_GOODS" },
    { ingredientId: SALT, name: "Muối", handlingType: "DRY_STOCK", dryStockKind: "SEASONING" },
  ]
  const changes = handling.handlingChanges(items, {
    [RICE]: "DRY_STOCK:DRY_GOODS",
    [SALT]: "DIRECT_USE",
  })
  assert.deepEqual(handling.handlingPayload(changes), [
    { ingredientId: SALT, handlingType: "DIRECT_USE", dryStockKind: null },
  ])
  // Dòng lưu kho cũ chưa có loại con: bản nháp là "" và bị chặn lưu tới khi chọn
  const legacy = [{ ingredientId: RICE, name: "Gạo tẻ", handlingType: "DRY_STOCK", dryStockKind: null }]
  const draft = { [RICE]: handling.toHandlingKind(legacy[0]) }
  assert.equal(draft[RICE], "")
  assert.equal(handling.handlingText(legacy[0]), "Lưu kho")
  assert.deepEqual(handling.dryStockMissingKind(legacy, draft), [RICE])
  assert.deepEqual(handling.dryStockMissingKind(legacy, { [RICE]: "DRY_STOCK:DRY_GOODS" }), [])
  assert.deepEqual(
    handling.handlingPayload(handling.handlingChanges(legacy, { [RICE]: "DRY_STOCK:DRY_GOODS" })),
    [{ ingredientId: RICE, handlingType: "DRY_STOCK", dryStockKind: "DRY_GOODS" }],
  )
})

test("TC-F2: hiển thị thay đổi loại với from/to dạng object", () => {
  const text = ({ from, to }) => `${handling.handlingText(from)} → ${handling.handlingText(to)}`
  assert.equal(
    text({
      from: { handlingType: "DRY_STOCK", dryStockKind: "DRY_GOODS" },
      to: { handlingType: "DRY_STOCK", dryStockKind: "SEASONING" },
    }),
    "Lưu kho – Đồ khô → Lưu kho – Gia vị",
  )
  assert.equal(
    text({ from: null, to: { handlingType: "DIRECT_USE", dryStockKind: null } }),
    "Chưa chọn → Dùng ngay",
  )
  assert.equal(handling.handlingText(null), "Chưa chọn")
  // Bản nháp FE tạo ra cùng dạng object với changes[] của BE
  const [change] = handling.handlingChanges(
    [{ ingredientId: RICE, name: "Gạo tẻ", handlingType: "DRY_STOCK", dryStockKind: "DRY_GOODS" }],
    { [RICE]: "DRY_STOCK:SEASONING" },
  )
  assert.deepEqual(change.from, { handlingType: "DRY_STOCK", dryStockKind: "DRY_GOODS" })
  assert.deepEqual(change.to, { handlingType: "DRY_STOCK", dryStockKind: "SEASONING" })
  assert.equal(text(change), "Lưu kho – Đồ khô → Lưu kho – Gia vị")
})

test("TC-F3: modal món chia tab theo loại, gia vị chỉ có muối", () => {
  const options = [
    {
      id: "e-rice",
      name: "Gạo tẻ",
      handlingType: "DRY_STOCK",
      dryStockKind: "DRY_GOODS",
      mainAllowed: true,
      seasoningAllowed: false,
    },
    {
      id: "e-greens",
      name: "Rau cải",
      handlingType: "DIRECT_USE",
      dryStockKind: null,
      mainAllowed: true,
      seasoningAllowed: false,
    },
    {
      id: "e-salt",
      name: "Muối",
      handlingType: "DRY_STOCK",
      dryStockKind: "SEASONING",
      mainAllowed: false,
      seasoningAllowed: true,
    },
  ]
  const tabs = dishOptions.dishMainOptionsByTab(options)
  const names = (list) => list.map((item) => item.name)
  assert.deepEqual(names(tabs.stock), ["Gạo tẻ"])
  assert.deepEqual(names(tabs.daily), ["Rau cải"])
  assert.ok(![...tabs.daily, ...tabs.stock].some((item) => item.name === "Muối"))
  assert.deepEqual(names(dishOptions.dishSeasoningOptions(options)), ["Muối"])
  assert.deepEqual(
    dishOptions.DISH_PICKER_TABS.map((tab) => tab.label),
    ["Đồ cần nhập hàng ngày", "Đồ có trong kho"],
  )
  // Gia vị chung của bữa: chỉ đồ lưu kho loại Gia vị
  assert.deepEqual(names(dishOptions.mealSeasoningOptions(options)), ["Muối"])
})

test("bộ lọc danh mục / màn kho tách Gia vị và Đồ khô trong nhóm lưu kho", () => {
  const rice = { handlingType: "DRY_STOCK", dryStockKind: "DRY_GOODS" }
  const salt = { handlingType: "DRY_STOCK", dryStockKind: "SEASONING" }
  const greens = { handlingType: "DIRECT_USE", dryStockKind: null }
  const pick = (filter) =>
    [rice, salt, greens].filter((item) => handling.matchesHandlingFilter(item, filter))
  assert.deepEqual(pick("all"), [rice, salt, greens])
  assert.deepEqual(pick("DRY_STOCK"), [rice, salt])
  assert.deepEqual(pick("DRY_STOCK:SEASONING"), [salt])
  assert.deepEqual(pick("DRY_STOCK:DRY_GOODS"), [rice])
  assert.deepEqual(pick("DIRECT_USE"), [greens])
  assert.equal(handling.matchesDryStockKind(salt, "SEASONING"), true)
  assert.equal(handling.matchesDryStockKind(rice, "SEASONING"), false)
  assert.equal(handling.matchesDryStockKind(rice, "all"), true)
  assert.equal(handling.dryStockKindText("SEASONING"), "Gia vị")
  assert.equal(handling.dryStockKindText(null), "")
})
