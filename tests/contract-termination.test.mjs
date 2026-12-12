import assert from "node:assert/strict";
import { test } from "node:test";
import {
  UNCATEGORIZED_KEY,
  collectCategoryOptions,
  collectSupplierOptions,
  dayText,
  endText,
  matchesIngredientFilter,
  outcomeGroups,
  replacementChanges,
  sameHandling,
  statusMeta,
} from "../src/lib/contractTermination.js";

const row = (entryId, replacement = null) => ({ entryId, replacement });

test("dayText đổi ngày yyyy-mm-dd sang dd/mm/yyyy", () => {
  assert.equal(dayText("2026-12-11"), "11/12/2026");
  assert.equal(dayText("2026-12-11T00:00:00.000Z"), "11/12/2026");
  assert.equal(dayText(null), "—");
});

test("statusMeta: chấm dứt khẩn, hủy liên kết, đã rút, đã kết thúc", () => {
  assert.equal(statusMeta({ status: "PENDING", urgent: true }).label, "Đang chấm dứt khẩn");
  assert.equal(statusMeta({ status: "PENDING", urgent: false }).label, "Đang hủy liên kết");
  assert.equal(statusMeta({ status: "WITHDRAWN" }).label, "Đã rút");
  assert.equal(statusMeta({ status: "COMPLETED", urgent: true }).label, "Đã kết thúc");
});

test("endText không dùng chữ hiệu lực", () => {
  assert.match(endText({ urgent: false, effectiveOn: "2026-12-11" }), /dùng được đến hết ngày 11\/12\/2026/);
  assert.match(endText({ urgent: true, effectiveOn: "2026-12-09" }), /phân bổ suất ăn xong bữa cuối cùng/);
});

test("sameHandling so cả loại đồ khô / gia vị", () => {
  assert.ok(sameHandling({ handlingType: "DIRECT_USE" }, { handlingType: "DIRECT_USE", dryStockKind: null }));
  assert.ok(!sameHandling(
    { handlingType: "DRY_STOCK", dryStockKind: "DRY_GOODS" },
    { handlingType: "DRY_STOCK", dryStockKind: "SEASONING" },
  ));
});

test("replacementChanges chỉ gửi dòng đổi khác đã lưu, bỏ dòng đã đổi xong", () => {
  const affected = [
    row("a"),
    row("b", { toEntryId: "x" }),
    row("c", { toEntryId: "y", appliedAt: "2026-12-12T00:00:00Z" }),
    row("d", { toEntryId: "z" }),
  ];
  const changes = replacementChanges(affected, { a: "n1", b: "", c: "n2", d: "z" });
  assert.deepEqual(changes, [
    { fromEntryId: "a", toEntryId: "n1" },
    { fromEntryId: "b", toEntryId: null },
  ]);
});

test("outcomeGroups bỏ nhóm rỗng và ghi rõ tự đổi vì trùng tên", () => {
  const groups = outcomeGroups(
    {
      replaced: [{ from: "Cá basa", to: "Cá basa", supplierName: "NCC B", auto: true }],
      removedDishes: ["Mực xào"],
      reopenedMenuDays: ["2026-12-14"],
      hiddenAllergies: [],
      returnedLots: [],
      cancelledOrders: [],
      keptOrders: [],
      skipped: [],
    },
    "NCC A",
  );
  assert.deepEqual(groups.map(group => group.key), ["menus", "dishes", "replaced"]);
  assert.equal(groups[0].items[0], "Thực đơn ngày 14/12/2026");
  assert.match(groups[2].items[0], /hệ thống tự đổi vì trùng tên/);
  for (const group of groups)
    for (const text of [group.title, group.hint, ...group.items])
      assert.doesNotMatch(text, /ghép|khôi phục|hiệu lực/);
});

test("bộ lọc danh mục nguyên liệu và nhà cung cấp khi chọn thay thế", () => {
  const categories = collectCategoryOptions([
    { category: "Thủy sản" },
    { category: "Rau củ" },
    { category: "Thủy sản" },
    { category: null },
  ]);
  assert.deepEqual(categories, [
    { value: "Rau củ", label: "Rau củ" },
    { value: "Thủy sản", label: "Thủy sản" },
    { value: UNCATEGORIZED_KEY, label: "Chưa phân loại" },
  ]);

  const suppliers = collectSupplierOptions([
    { supplierId: "s2", supplierName: "NCC Xanh" },
    { supplierId: "s1", supplierName: "NCC An" },
    { supplierId: "s2", supplierName: "NCC Xanh" },
  ]);
  assert.deepEqual(suppliers, [
    { value: "s1", label: "NCC An" },
    { value: "s2", label: "NCC Xanh" },
  ]);

  assert.ok(
    matchesIngredientFilter(
      { name: "Cá basa phi lê", category: "Thủy sản" },
      { categoryFilter: "Thủy sản", search: "basa" },
    ),
  );
  assert.ok(
    !matchesIngredientFilter(
      { name: "Cá basa phi lê", category: "Thủy sản" },
      { categoryFilter: "Rau củ" },
    ),
  );
  assert.ok(
    matchesIngredientFilter(
      { name: "Gia vị tổng hợp", category: null },
      { categoryFilter: UNCATEGORIZED_KEY },
    ),
  );
});
