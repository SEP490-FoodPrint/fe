import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let server;
let adapter;

before(async () => {
  server = await createServer({
    cacheDir: "/tmp/foodprint-ingredient-order-adapter-tests-vite",
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, entries: [] },
    appType: "custom",
  });
  adapter = await server.ssrLoadModule(
    "/src/services/IngredientOrderService/adapter.js",
  );
});

after(async () => {
  if (server) await server.close();
});

// =============================================================================
// 1. DANH MỤC NGUYÊN LIỆU — inferHandlingType & adaptCatalogItem
// =============================================================================
test("inferHandlingType: normal dry vs fresh keywords and entry override", () => {
  const { inferHandlingType } = adapter;

  // Normal: dry goods keywords
  assert.equal(inferHandlingType({ name: "Gạo tám thơm" }), "DRY_STOCK");
  assert.equal(inferHandlingType({ name: "Nước mắm" }), "DRY_STOCK");

  // Normal: fresh goods keywords
  assert.equal(inferHandlingType({ name: "Thịt heo nạc vai" }), "DIRECT_USE");
  assert.equal(inferHandlingType({ name: "Rau cải xanh" }), "DIRECT_USE");

  // Normal: ingredient_entries overrides keyword inference
  const entries = [{ ingredientId: "ing-1", handlingType: "DRY_STOCK" }];
  assert.equal(
    inferHandlingType({ id: "ing-1", name: "Rau khô đóng gói" }, entries),
    "DRY_STOCK",
  );
});

test("inferHandlingType & adaptCatalogItem: boundary and abnormal inputs", () => {
  const { HANDLING_TYPES, inferHandlingType, adaptCatalogItem } = adapter;

  // Boundary: empty object defaults to DIRECT_USE
  assert.equal(inferHandlingType({}), "DIRECT_USE");

  // Abnormal: null/undefined item returns null from adaptCatalogItem
  assert.equal(adaptCatalogItem(null), null);
  assert.equal(adaptCatalogItem(undefined), null);

  // Normal: adaptCatalogItem populates DRY_STOCK defaults
  const dry = adaptCatalogItem({ id: "ing-dry", name: "Muối tinh" });
  assert.equal(dry.handlingType, "DRY_STOCK");
  assert.deepEqual(dry.handlingMeta, HANDLING_TYPES.DRY_STOCK);
  assert.equal(dry.shelfLifeDays, 180);
  assert.equal(dry.minOrderQty, 10);

  // Normal: adaptCatalogItem populates DIRECT_USE defaults
  const fresh = adaptCatalogItem({ id: "ing-fresh", name: "Cá thu tươi" });
  assert.equal(fresh.handlingType, "DIRECT_USE");
  assert.deepEqual(fresh.handlingMeta, HANDLING_TYPES.DIRECT_USE);
  assert.equal(fresh.shelfLifeDays, 2);
  assert.equal(fresh.minOrderQty, 5);
});

// =============================================================================
// 2. ĐỒ LƯU KHO & ĐỒ TƯƠI 2 ĐỢT — adaptDeliveryItem
// =============================================================================
test("adaptDeliveryItem: normal DRY_STOCK, DIRECT_USE Batch 1/2, and abnormal null", () => {
  const { adaptDeliveryItem } = adapter;

  // Abnormal
  assert.equal(adaptDeliveryItem(null), null);

  // Normal: DRY_STOCK delivery
  const dryDelivery = adaptDeliveryItem({
    id: "del-1",
    deliveryNo: "DN-001",
    orderType: "DRY_STOCK",
    status: "IN_TRANSIT",
    deliveryDate: "2026-11-28",
    createdAt: "2026-11-27T08:00:00.000Z",
    items: [
      {
        id: "item-1",
        ingredientName: "Gạo tám",
        quantity: "50",
        unit: "kg",
      },
    ],
  });
  assert.equal(dryDelivery.id, "del-1");
  assert.equal(dryDelivery.batchType, "DRY_STOCK");
  assert.equal(dryDelivery.batchLabel, "Đồ lưu kho");
  assert.equal(dryDelivery.items.length, 1);

  // Normal: DIRECT_USE Batch 2 delivery
  const freshBatch2 = adaptDeliveryItem({
    id: "del-2",
    deliveryNo: "DN-002",
    orderType: "DIRECT_USE",
    batchNo: 2,
    status: "DELIVERED",
    deliveryDate: "2026-11-27",
    createdAt: "2026-11-27T09:00:00.000Z",
    items: [
      {
        id: "item-2",
        ingredientName: "Thịt gà",
        quantity: "12.5",
        unit: "kg",
      },
    ],
  });
  assert.equal(freshBatch2.id, "del-2");
  assert.equal(freshBatch2.batchType, "BATCH_2");
  assert.equal(freshBatch2.batchLabel, "Đợt 2 (Cân đối sĩ số)");
});
