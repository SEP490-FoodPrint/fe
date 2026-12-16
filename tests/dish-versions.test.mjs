import assert from "node:assert/strict";
import test from "node:test";
import { NO_DATA_TEXT } from "../src/constants/ui.js";
import {
  isNewVersionEdit,
  newVersionNotice,
  replacementDishToOpen,
  saveResultMessage,
  versionRows,
} from "../src/pages/SCHOOL/DishCatalog/component/dishVersionRules.js";
import { dishMissingGrades } from "../src/pages/SCHOOL/DishCatalog/component/dishStandardRules.js";

test("isNewVersionEdit chỉ trả true khi editMode là NEW_VERSION", () => {
  assert.equal(isNewVersionEdit({ editMode: "NEW_VERSION" }), true);
  assert.equal(isNewVersionEdit({ editMode: "IN_PLACE" }), false);
  assert.equal(isNewVersionEdit({ editMode: "LOCKED" }), false);
  assert.equal(isNewVersionEdit({}), false);
  assert.equal(isNewVersionEdit(null), false);
});

test("newVersionNotice khớp nội dung thông báo tạo phiên bản mới", () => {
  assert.equal(
    newVersionNotice,
    "Món đã dùng trong thực đơn trước đây. Lưu sẽ tạo phiên bản mới; thực đơn đã duyệt giữ bản cũ, thực đơn nháp chuyển sang bản mới.",
  );
});

test("saveResultMessage trả thông báo đúng theo replacedDishId và updatedMenuIds", () => {
  assert.equal(saveResultMessage(null), null);
  assert.equal(saveResultMessage({ id: "d2", replacedDishId: null, updatedMenuIds: [] }), null);
  assert.equal(
    saveResultMessage({ id: "d2", replacedDishId: "d1", updatedMenuIds: [] }),
    "Đã tạo phiên bản mới.",
  );
  assert.equal(
    saveResultMessage({ id: "d2", replacedDishId: "d1", updatedMenuIds: ["m1", "m2", "m3"] }),
    "Đã tạo phiên bản mới. Đã cập nhật 3 thực đơn nháp.",
  );
});

test("replacementDishToOpen chỉ trả món mới trong danh mục khi vừa tạo phiên bản", () => {
  const rows = [
    { id: "d1", name: "Canh chua" },
    { id: "d2", name: "Canh chua cá" },
  ];
  assert.equal(
    replacementDishToOpen({ id: "d2", replacedDishId: "d0", updatedMenuIds: [] }, rows),
    rows[1],
  );
  assert.equal(replacementDishToOpen({ id: "d2", replacedDishId: null }, rows), null);
  assert.equal(replacementDishToOpen({ id: "d9", replacedDishId: "d0" }, rows), null);
  assert.equal(replacementDishToOpen({ id: "d2", replacedDishId: "d0" }, null), null);
  assert.equal(replacementDishToOpen(null, rows), null);
});

test("versionRows định dạng ngày giờ VN dd/mm/yyyy HH:mm và giữ thứ tự", () => {
  assert.deepEqual(versionRows(null), []);

  const rows = versionRows([
    {
      id: "d3",
      name: "Thịt kho tàu",
      status: "ACTIVE",
      createdAt: "2026-12-08T01:05:00.000Z",
      isCurrent: true,
    },
    {
      id: "d2",
      name: "Thịt kho",
      status: "INACTIVE",
      createdAt: "2026-12-07T17:30:00.000Z",
      isCurrent: false,
    },
    {
      id: "d1",
      name: "",
      status: "INACTIVE",
      createdAt: "invalid-date",
      isCurrent: false,
    },
  ]);

  assert.deepEqual(rows, [
    {
      id: "d3",
      name: "Thịt kho tàu",
      createdLabel: "08/12/2026 08:05",
      isCurrent: true,
    },
    {
      id: "d2",
      name: "Thịt kho",
      createdLabel: "08/12/2026 00:30",
      isCurrent: false,
    },
    {
      id: "d1",
      name: NO_DATA_TEXT,
      createdLabel: NO_DATA_TEXT,
      isCurrent: false,
    },
  ]);
});

test("dishMissingGrades xác định đúng các khối thiếu khẩu phần", () => {
  const grades = [
    { id: "g1", name: "Khối 1" },
    { id: "g2", name: "Khối 2" },
  ];
  assert.deepEqual(
    dishMissingGrades(
      { gradeRecipes: [{ gradeId: "g1", portionQuantity: 100 }] },
      grades,
    ),
    [{ id: "g2", name: "Khối 2" }],
  );
  assert.deepEqual(
    dishMissingGrades(
      {
        gradeRecipes: [
          { gradeId: "g1", portionQuantity: 100 },
          { gradeId: "g2", lines: [{ ingredientId: "i1" }] },
        ],
      },
      grades,
    ),
    [],
  );
});
