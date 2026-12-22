import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { AxiosError } from "axios";
import { createServer } from "vite";

const SCHOOL_ID = "00000000-0000-4000-8000-000000000101";
const SUPPLIER_ID = "00000000-0000-4000-8000-000000000201";
const CONTRACT_ID = "00000000-0000-4000-8000-000000000202";
const INGREDIENT_ID = "00000000-0000-4000-8000-000000000301";
const ENTRY_ID = "00000000-0000-4000-8000-000000000401";
const ORDER_1_ID = "00000000-0000-4000-8000-000000000501";
const ORDER_2_ID = "00000000-0000-4000-8000-000000000502";

let server;
let http;
let IngredientOrderService;
let requests = [];
let respond = () => ({ success: true, statusCode: 200, data: { items: [] } });

const savedWindow = globalThis.window;

before(async () => {
  server = await createServer({
    cacheDir: "/tmp/foodprint-ingredient-order-service-tests-vite",
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, entries: [] },
    appType: "custom",
  });

  globalThis.window = {
    location: { replace: () => assert.fail("Unexpected navigation redirect") },
  };

  http = (await server.ssrLoadModule("/src/services/01_axios/index.js")).default;
  IngredientOrderService = (
    await server.ssrLoadModule("/src/services/IngredientOrderService/index.js")
  ).default;

  http.defaults.adapter = async (config) => {
    requests.push(config);
    const payload = await respond(config);
    return {
      status: payload.statusCode || 200,
      statusText: "OK",
      headers: {},
      config,
      data: payload,
    };
  };
});

after(async () => {
  globalThis.window = savedWindow;
  if (server) await server.close();
});

beforeEach(() => {
  requests = [];
});

// =============================================================================
// 1. ĐỒ TƯƠI 2 ĐỢT — getFreshDemand
// =============================================================================
test("getFreshDemand: normal 200 and abnormal 422 error handling", async () => {
  respond = (config) => {
    if (config.url === "/supply-requests/fresh-demand") {
      return {
        success: true,
        statusCode: 200,
        data: {
          date: "2026-11-27",
          batchNo: 1,
          items: [{ ingredientEntryId: ENTRY_ID, orderQuantity: 25 }],
        },
      };
    }
    return { success: true, statusCode: 200, data: {} };
  };

  const ok = await IngredientOrderService.getFreshDemand({
    date: "2026-11-27",
    batchNo: 1,
  });
  assert.equal(ok.error, null);
  assert.equal(ok.data.batchNo, 1);
  assert.equal(ok.data.items[0].orderQuantity, 25);
  assert.equal(requests[0].params.batchNo, "1");

  // Abnormal: 422 from backend returns { data: null, error }
  respond = (config) => {
    throw new AxiosError("Unprocessable", "ERR_BAD_REQUEST", config, null, {
      status: 422,
      data: { message: "Chưa có thực đơn đã duyệt cho ngày này" },
    });
  };
  const fail = await IngredientOrderService.getFreshDemand({
    date: "2026-11-27",
    batchNo: 1,
  });
  assert.equal(fail.data, null);
  assert.equal(fail.error, "Chưa có thực đơn đã duyệt cho ngày này");
});

// =============================================================================
// 2. ĐỒ TƯƠI ĐỢT 1 — createBatch1Order
// =============================================================================
test("createBatch1Order: creates DIRECT_USE batch 1 order and auto-sends to supplier", async () => {
  respond = (config) => {
    const url = config.url;
    if (url === "/ingredient-entries") {
      return {
        success: true,
        data: {
          items: [
            {
              id: ENTRY_ID,
              ingredientId: INGREDIENT_ID,
              handlingType: "DIRECT_USE",
              status: "ACTIVE",
            },
          ],
          pagination: { hasNext: false },
        },
      };
    }
    if (url === "/supplier-partnerships") {
      return {
        success: true,
        data: {
          items: [
            {
              supplierId: SUPPLIER_ID,
              contracts: [{ id: CONTRACT_ID, status: "ACTIVE", eligible: true }],
            },
          ],
          pagination: { hasNext: false },
        },
      };
    }
    if (url === "/ingredients") {
      return {
        success: true,
        data: {
          items: [
            {
              id: INGREDIENT_ID,
              supplierId: SUPPLIER_ID,
              name: "Thịt heo nạc",
              defaultUnit: "kg",
              Supplier: { id: SUPPLIER_ID, name: "NCC A" },
            },
          ],
          pagination: { hasNext: false },
        },
      };
    }
    if (config.method === "post" && url === "/supply-requests") {
      return {
        success: true,
        statusCode: 201,
        data: { id: ORDER_1_ID, status: "DRAFT" },
      };
    }
    if (
      config.method === "post" &&
      url === `/supply-requests/${ORDER_1_ID}/send`
    ) {
      return {
        success: true,
        statusCode: 200,
        data: { id: ORDER_1_ID, status: "SENT" },
      };
    }
    return { success: true, data: { items: [] } };
  };

  const result = await IngredientOrderService.createBatch1Order({
    orderDate: "2026-11-27",
    plannedPortions: 100,
    maxPortions: 100,
    items: [
      {
        ingredientEntryId: ENTRY_ID,
        name: "Thịt heo nạc",
        orderedQty: 15,
        unit: "kg",
      },
    ],
  });

  assert.ok(result);
  const createReq = requests.find(
    (r) => r.method === "post" && r.url === "/supply-requests",
  );
  assert.ok(createReq);
  const createPayload =
    typeof createReq.data === "string"
      ? JSON.parse(createReq.data)
      : createReq.data;
  assert.equal(createPayload.orderType, "DIRECT_USE");
  assert.equal(createPayload.batchNo, 1);
  assert.equal(createPayload.supplierId, SUPPLIER_ID);
  assert.equal(createPayload.items[0].quantity, 15);

  const sendReq = requests.find(
    (r) =>
      r.method === "post" && r.url === `/supply-requests/${ORDER_1_ID}/send`,
  );
  assert.ok(sendReq);

  // Abnormal: empty items throws
  await assert.rejects(
    () =>
      IngredientOrderService.createBatch1Order({
        orderDate: "2026-11-27",
        items: [],
      }),
    /Không có nguyên liệu tươi sống nào/,
  );
});

// =============================================================================
// 3. ĐỒ TƯƠI ĐỢT 2 — createBatch2Order
// =============================================================================
test("createBatch2Order: creates DIRECT_USE batch 2 order from batch 1 and rejects missing batch 1", async () => {
  respond = (config) => {
    const url = config.url;
    if (url === "/deliveries") {
      return { success: true, data: { items: [], pagination: { hasNext: false } } };
    }
    if (url === "/supply-requests") {
      return {
        success: true,
        data: {
          items: [
            {
              id: ORDER_1_ID,
              requestNo: "PN-20261127-0001-D1",
              schoolId: SCHOOL_ID,
              supplierId: SUPPLIER_ID,
              supplierName: "NCC A",
              orderType: "DIRECT_USE",
              batchNo: 1,
              status: "SENT",
              requestedDeliveryDate: "2026-11-27",
              createdAt: "2026-11-27T01:00:00.000Z",
              items: [
                {
                  id: "item-1",
                  ingredientEntryId: ENTRY_ID,
                  ingredientName: "Thịt heo nạc",
                  requestedQuantity: "15",
                  unit: "kg",
                },
              ],
            },
          ],
          pagination: { hasNext: false },
        },
      };
    }
    if (url === "/ingredient-entries") {
      return {
        success: true,
        data: {
          items: [
            {
              id: ENTRY_ID,
              ingredientId: INGREDIENT_ID,
              handlingType: "DIRECT_USE",
              status: "ACTIVE",
            },
          ],
          pagination: { hasNext: false },
        },
      };
    }
    if (url === "/supplier-partnerships") {
      return {
        success: true,
        data: {
          items: [
            {
              supplierId: SUPPLIER_ID,
              contracts: [{ id: CONTRACT_ID, status: "ACTIVE", eligible: true }],
            },
          ],
          pagination: { hasNext: false },
        },
      };
    }
    if (url === "/ingredients") {
      return {
        success: true,
        data: {
          items: [
            {
              id: INGREDIENT_ID,
              supplierId: SUPPLIER_ID,
              name: "Thịt heo nạc",
              defaultUnit: "kg",
              Supplier: { id: SUPPLIER_ID, name: "NCC A" },
            },
          ],
          pagination: { hasNext: false },
        },
      };
    }
    if (config.method === "post" && url === "/supply-requests") {
      return {
        success: true,
        statusCode: 201,
        data: { id: ORDER_2_ID, status: "DRAFT" },
      };
    }
    if (
      config.method === "post" &&
      url === `/supply-requests/${ORDER_2_ID}/send`
    ) {
      return {
        success: true,
        statusCode: 200,
        data: { id: ORDER_2_ID, status: "SENT" },
      };
    }
    return { success: true, data: { items: [] } };
  };

  const res = await IngredientOrderService.createBatch2Order({
    batch1DeliveryId: ORDER_1_ID,
    actualAttendance: 110,
    orderDate: "2026-11-27",
    items: [
      {
        ingredientEntryId: ENTRY_ID,
        name: "Thịt heo nạc",
        orderedQty: 18,
        unit: "kg",
      },
    ],
  });

  assert.equal(res.success, true);
  assert.equal(res.actualAttendance, 110);

  const postReq = requests.find(
    (r) => r.method === "post" && r.url === "/supply-requests",
  );
  assert.ok(postReq);
  const payload =
    typeof postReq.data === "string" ? JSON.parse(postReq.data) : postReq.data;
  assert.equal(payload.orderType, "DIRECT_USE");
  assert.equal(payload.batchNo, 2);
  assert.equal(payload.items[0].quantity, 18);

  // Abnormal: missing Batch 1 order throws
  await assert.rejects(
    () =>
      IngredientOrderService.createBatch2Order({
        batch1DeliveryId: "non-existent-id",
        actualAttendance: 100,
      }),
    /Không tìm thấy thông tin đơn hàng Đợt 1/,
  );
});

// =============================================================================
// BUG-05 — getDeliveries không gọi chi tiết từng đơn (N+1)
// =============================================================================
test("getDeliveries: lấy mặt hàng qua ?include=items, không gọi /supply-requests/:id từng đơn", async () => {
  const orders = Array.from({ length: 30 }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(600 + index).padStart(12, "0")}`,
    requestNo: `FP-SR-${String(10000 + index)}`,
    supplierId: SUPPLIER_ID,
    supplierName: "NCC Rau Sạch",
    status: "SENT",
    orderType: "DIRECT_USE",
    batchNo: 1,
    requestedDeliveryDate: "2026-12-22",
    note: null,
    items: [
      {
        id: `item-${index}`,
        ingredientEntryId: ENTRY_ID,
        ingredientName: "Rau cải",
        handlingType: "DIRECT_USE",
        requestedQuantity: "5.000",
        unit: "kg",
        note: null,
      },
    ],
  }));
  respond = (config) => {
    if (config.url === "/supply-requests")
      return { success: true, statusCode: 200, data: { items: orders } };
    return { success: true, statusCode: 200, data: { items: [] } };
  };

  const result = await IngredientOrderService.getDeliveries();

  const list = requests.filter((config) => config.url === "/supply-requests");
  assert.equal(list.length, 1);
  assert.equal(list[0].params?.include, "items");
  assert.equal(
    requests.filter((config) => /^\/supply-requests\/[0-9a-f-]{36}$/.test(config.url)).length,
    0,
  );
  const items = (result?.data?.items || result?.items || result || []);
  const flat = JSON.stringify(items);
  assert.ok(flat.includes("Rau cải"), "mặt hàng từ include=items vẫn được hiển thị");
});
