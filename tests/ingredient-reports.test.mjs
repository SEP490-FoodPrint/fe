import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildConsolidatedRows,
  buildDeliveryChartData,
  computeKpiStats,
  evaluateDeliveryTiming,
  evaluateInventoryItem,
  filterDeliveriesByRange,
} from "../src/pages/SCHOOL/IngredientReports/reportMetrics.js";

test("filterDeliveriesByRange lọc đúng tháng hiện tại và 7 ngày gần nhất", () => {
  const deliveries = [
    { id: "1", deliveryDate: "2026-12-13" },
    { id: "2", deliveryDate: "2026-12-08" },
    { id: "3", deliveryDate: "2026-12-01" },
    { id: "4", deliveryDate: "2026-11-30" },
  ];
  assert.equal(filterDeliveriesByRange(deliveries, "ALL", "2026-12-13").length, 4);
  assert.deepEqual(
    filterDeliveriesByRange(deliveries, "MONTH", "2026-12-13").map(d => d.id),
    ["1", "2", "3"],
  );
  assert.deepEqual(
    filterDeliveriesByRange(deliveries, "WEEK", "2026-12-13").map(d => d.id),
    ["1", "2"],
  );
});

test("evaluateInventoryItem tính đúng hạn dùng gần nhất từ lô tồn và ngưỡng safetyStock", () => {
  const item = evaluateInventoryItem(
    {
      id: "dry-1",
      name: "Dầu thực vật",
      currentStock: 20,
      safetyStock: 90,
      lots: [
        { status: "AVAILABLE", availableQuantity: 15, receivedQuantity: 40, expiryDate: "2026-12-23" },
        { status: "RELEASED", availableQuantity: 5, receivedQuantity: 20, expiryDate: "2027-06-01" },
        { status: "EXHAUSTED", availableQuantity: 0, receivedQuantity: 10, expiryDate: "2026-12-01" },
      ],
    },
    "2026-12-13",
  );
  assert.equal(item.totalReceived, 70);
  assert.equal(item.nearestExpiryDays, 10);
  assert.equal(item.expiryType, "WARNING");
  assert.equal(item.stockStatus, "DANGER");
  assert.equal(item.needsAttention, true);
});

test("computeKpiStats tính chỉ số vận hành thực tế và không chứa thống kê tiền", () => {
  const deliveries = [
    { id: "d1", status: "RECEIVED", batchType: "BATCH_1", deliveryTime: "06:10", deliveryDate: "2026-12-13" },
    { id: "d2", status: "REJECTED", batchType: "BATCH_2", deliveryTime: "08:55", deliveryDate: "2026-12-13" },
    { id: "d3", status: "IN_TRANSIT", batchType: "BATCH_1", deliveryTime: "06:00", deliveryDate: "2026-12-13" },
  ];
  const inventory = [
    evaluateInventoryItem({ id: "i1", name: "Gạo", currentStock: 1000, safetyStock: 1500, lots: [] }, "2026-12-13"),
  ];
  const stats = computeKpiStats(deliveries, inventory);
  assert.equal(stats.totalDeliveries, 3);
  assert.equal(stats.passedCount, 1);
  assert.equal(stats.rejectedCount, 1);
  assert.equal(stats.passRate, 50);
  assert.equal(stats.onTimeCount, 1);
  assert.equal(stats.lateCount, 1);
  assert.equal(stats.onTimeRate, 50);
  assert.equal("savedMoney" in stats, false);
  assert.equal(evaluateDeliveryTiming(deliveries[2]), "NOT_APPLICABLE");
});

test("buildDeliveryChartData trả mảng rỗng khi không có phiếu, không sinh dữ liệu giả", () => {
  assert.deepEqual(buildDeliveryChartData([]), []);
  const chart = buildDeliveryChartData([
    { status: "RECEIVED", deliveryDate: "2026-12-13" },
    { status: "REJECTED", deliveryDate: "2026-12-13" },
    { status: "CANCELLED", deliveryDate: "2026-12-13" },
  ]);
  assert.deepEqual(chart, [
    {
      rawDate: "2026-12-13",
      date: "13/12",
      fullDate: "13/12/2026",
      passed: 1,
      rejected: 1,
      pending: 0,
    },
  ]);
});

test("buildConsolidatedRows tổng hợp thật từ đồ khô và đồ tươi đã nhận", () => {
  const dry = evaluateInventoryItem(
    {
      id: "d1",
      code: "NLK-001",
      name: "Muối i-ốt",
      dryStockKind: "SEASONING",
      unit: "kg",
      currentStock: 40,
      safetyStock: 50,
      supplierName: "NCC Gia Vị",
      lots: [{ status: "AVAILABLE", availableQuantity: 40, receivedQuantity: 60, expiryDate: "2027-12-01" }],
    },
    "2026-12-13",
  );
  const deliveries = [
    {
      status: "RECEIVED",
      supplierName: "NCC Tươi",
      items: [{ ingredientId: "f1", ingredientName: "Thịt lợn", handlingType: "DIRECT_USE", unit: "kg", deliveredQty: 12.3 }],
    },
    {
      status: "RECEIVED",
      supplierName: "NCC Tươi",
      items: [{ ingredientId: "f1", ingredientName: "Thịt lợn", handlingType: "DIRECT_USE", unit: "kg", deliveredQty: 7.7 }],
    },
  ];
  const rows = buildConsolidatedRows([dry], deliveries);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].deliveredQty, 60);
  assert.equal(rows[0].typeLabel, "Lưu kho – Gia vị");
  assert.equal(rows[1].deliveredQty, 20);
  assert.equal(rows[1].typeLabel, "Tươi sống");
});
