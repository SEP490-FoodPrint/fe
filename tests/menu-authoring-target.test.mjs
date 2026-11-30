import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMenuAuthoringUrl,
  parseMenuAuthoringTarget,
  resolveInitialAuthoringGrades,
} from "../src/services/MenuService/authoringTarget.js";

const GRADES = [
  { id: "g1", label: "Khối Mầm" },
  { id: "g2", label: "Khối Chồi" },
  { id: "g3", label: "Khối Lá" },
];

test("parseMenuAuthoringTarget reads query params and normalizes location state", () => {
  const fromQuery = parseMenuAuthoringTarget({
    search: "?week=2026-12-07&mode=complete&menuId=m13&grades=g1,g2&mealType=AFTERNOON",
  });
  assert.deepEqual(fromQuery, {
    initialDate: "2026-12-07",
    initialMode: "complete",
    initialMenuId: "m13",
    initialGradeIds: ["g1", "g2"],
    initialMealType: "AFTERNOON",
    returnTo: "",
  });

  const fromState = parseMenuAuthoringTarget({
    search: "?week=2026-11-30",
    state: {
      initialDate: "07/12/2026",
      initialMode: "edit",
      initialMenuId: "m99",
      initialGradeIds: ["g3"],
      initialMealType: "LUNCH",
      returnTo: "/school/health-overview",
    },
  });
  assert.deepEqual(fromState, {
    initialDate: "2026-12-07",
    initialMode: "edit",
    initialMenuId: "m99",
    initialGradeIds: ["g3"],
    initialMealType: "LUNCH",
    returnTo: "/school/health-overview",
  });
});

test("buildMenuAuthoringUrl encodes week, mode, menuId, and grades cleanly", () => {
  const url = buildMenuAuthoringUrl({
    weekStartDate: "2026-12-07",
    mode: "edit",
    menuId: "m13",
    gradeIds: ["g1", "g2"],
    returnTo: "/school/health-overview",
  });
  assert.equal(
    url,
    "/school/menu-planning/create?week=2026-12-07&mode=edit&menuId=m13&grades=g1%2Cg2&returnTo=%2Fschool%2Fhealth-overview",
  );
});

test("resolveInitialAuthoringGrades selects existing unfinished menu in complete/default mode", () => {
  const menus = [
    { id: "m-approved", status: "APPROVED", isSchoolWide: false, gradeIds: ["g1"] },
    { id: "m-draft", status: "DRAFT", isSchoolWide: false, gradeIds: ["g2"] },
    { id: "m-rev", status: "REVISION_REQUIRED", isSchoolWide: false, gradeIds: ["g3"] },
  ];

  // Ưu tiên REVISION_REQUIRED trước DRAFT
  assert.deepEqual(
    resolveInitialAuthoringGrades({
      availableMenus: menus,
      gradeOptions: GRADES,
      requestedMode: "complete",
    }),
    { gradeIds: ["g3"], matchedMenu: menus[2] },
  );

  // Mở bằng menuId của bản nháp cụ thể
  assert.deepEqual(
    resolveInitialAuthoringGrades({
      availableMenus: menus,
      gradeOptions: GRADES,
      requestedMenuId: "m-draft",
      requestedMode: "complete",
    }),
    { gradeIds: ["g2"], matchedMenu: menus[1] },
  );

  // Thực đơn toàn trường (isSchoolWide: true) tự chọn toàn bộ khối
  const schoolWideDraft = { id: "m-all", status: "DRAFT", isSchoolWide: true, gradeIds: [] };
  assert.deepEqual(
    resolveInitialAuthoringGrades({
      availableMenus: [schoolWideDraft],
      gradeOptions: GRADES,
      requestedMode: "complete",
    }),
    { gradeIds: ["g1", "g2", "g3"], matchedMenu: schoolWideDraft },
  );
});

test("resolveInitialAuthoringGrades selects uncovered grades in create mode", () => {
  const menus = [
    { id: "m-draft", status: "DRAFT", isSchoolWide: false, gradeIds: ["g1"] },
  ];
  assert.deepEqual(
    resolveInitialAuthoringGrades({
      availableMenus: menus,
      gradeOptions: GRADES,
      requestedMode: "create",
    }),
    { gradeIds: ["g2", "g3"], matchedMenu: null },
  );
});
