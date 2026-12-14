import assert from "node:assert/strict"
import test from "node:test"
import {
  ASSESSMENT_MESSAGES,
  assessmentFieldId,
  assessmentReducer,
  buildItemKey,
  buildMealKey,
  clearAssessmentErrors,
  countAssessmentItems,
  createAssessmentDraft,
  errorKey,
  mapAssessmentServerErrors,
  normalizeAssessmentOptions,
  orderedErrorKeys,
  previewMealConclusion,
  retainedSampleMeta,
  serializeAssessmentDraft,
  validateAssessmentDraft,
} from "../src/pages/COMMON/FoodSafetyIncidents/components/sampleAssessmentModel.js"
import {
  FOOD_TRACE_MODE,
  FOOD_TRACE_TEXT,
  foodTraceMealView,
  formatDishBatch,
  formatSourceFacility,
  normalizeFoodTrace,
} from "../src/pages/COMMON/FoodSafetyIncidents/components/foodTraceModel.js"
import {
  clampZoom,
  collectAllPaths,
  computeSiblingConnectorVars,
  filterFlaggedBranches,
  hasFlaggedNode,
  LINE_FLAGGED,
  LINE_NORMAL,
  MAX_ZOOM,
  mealNodeView,
  MIN_ZOOM,
  nodeTitle,
  sampleNodeView,
  TRACE_TIERS_TEXT,
} from "../src/pages/COMMON/FoodSafetyIncidents/components/traceTreeModel.js"
import {
  DECISION_STATUS_FILTER,
  formatDecisionTarget,
  getDecisionActionMeta,
  getDecisionStatusMeta,
  getTargetTypeLabel,
  normalizeStatusFilter,
} from "../src/pages/SUPPLIER/SupplierEnforcementDecisions/component/decisionMeta.js"

const BATCH_A = "00000000-0000-4000-8000-0000000000a1"
const BATCH_B = "00000000-0000-4000-8000-0000000000b1"
const DISH_RICE = "00000000-0000-4000-8000-0000000000d1"
const DISH_SOUP = "00000000-0000-4000-8000-0000000000d2"
const LOT_RICE = "00000000-0000-4000-8000-0000000000e1"
const LOT_PORK = "00000000-0000-4000-8000-0000000000e2"
const LOT_VEG = "00000000-0000-4000-8000-0000000000e3"
const MEAL_LUNCH = "00000000-0000-4000-8000-0000000000f1"
const MEAL_SNACK = "00000000-0000-4000-8000-0000000000f2"

const OPTIONS_PAYLOAD = {
  editable: true,
  hasResult: false,
  meals: [
    {
      mealDate: "2026-12-10",
      schoolMealId: MEAL_LUNCH,
      mealName: "Bữa trưa",
      kitchenFault: null,
      items: [
        {
          cookingBatchId: BATCH_A,
          cookingBatchCode: "MN-001",
          dishId: DISH_RICE,
          dishName: "Cơm thịt kho",
          retainedSample: { id: "s1", status: "STORED" },
          lots: [
            { ingredientLotId: LOT_RICE, ingredientName: "Gạo", lotCode: "FP-LO-00012" },
            { ingredientLotId: LOT_PORK, ingredientName: "Thịt heo", lotCode: "FP-LO-00013" },
          ],
          assessment: null,
        },
        {
          cookingBatchId: BATCH_B,
          cookingBatchCode: null,
          dishId: DISH_SOUP,
          dishName: "Canh rau",
          retainedSample: null,
          lots: [{ ingredientLotId: LOT_VEG, ingredientName: "Rau cải", lotCode: "FP-LO-00014" }],
          assessment: null,
        },
      ],
    },
    {
      mealDate: "2026-12-10",
      schoolMealId: MEAL_SNACK,
      mealName: "Bữa xế",
      kitchenFault: null,
      items: [],
    },
  ],
}

const RICE_KEY = buildItemKey(BATCH_A, DISH_RICE)
const SOUP_KEY = buildItemKey(BATCH_B, DISH_SOUP)
const LUNCH_KEY = buildMealKey("2026-12-10", MEAL_LUNCH)
const SNACK_KEY = buildMealKey("2026-12-10", MEAL_SNACK)

function freshState() {
  const options = normalizeAssessmentOptions(OPTIONS_PAYLOAD)
  return { options, draft: createAssessmentDraft(options) }
}

function apply(draft, ...actions) {
  return actions.reduce(assessmentReducer, draft)
}

// ---------- A/B: form xác nhận mẫu lưu ----------

test("normalizes options into meals/items with 'Tên nguyên liệu - mã lô' labels and no supplier name", () => {
  const { options } = freshState()
  assert.equal(options.editable, true)
  assert.equal(options.meals.length, 2)
  assert.equal(countAssessmentItems(options), 2)
  const rice = options.meals[0].items[0]
  assert.equal(rice.key, RICE_KEY)
  assert.deepEqual(
    rice.lots.map(lot => lot.label),
    ["Gạo - FP-LO-00012", "Thịt heo - FP-LO-00013"],
  )
  assert.equal(options.meals[0].items[1].retainedSample, null)
})

test("retained sample badge labels cover stored, disposed and missing samples", () => {
  assert.deepEqual(retainedSampleMeta({ id: "s", status: "STORED" }), { label: "Đã lưu mẫu", tone: "success" })
  assert.deepEqual(retainedSampleMeta({ id: "s", status: "DISPOSED" }), { label: "Mẫu đã hủy", tone: "warning" })
  assert.deepEqual(retainedSampleMeta(null), { label: "Không có mẫu lưu", tone: "muted" })
})

test("every item requires one of the two statuses", () => {
  const { options, draft } = freshState()
  const errors = validateAssessmentDraft(options, draft)
  assert.equal(errors[errorKey.status(RICE_KEY)], ASSESSMENT_MESSAGES.statusRequired)
  assert.equal(errors[errorKey.status(SOUP_KEY)], ASSESSMENT_MESSAGES.statusRequired)
  assert.equal(Object.keys(errors).length, 2)
})

test("HAS_ISSUE requires at least one lot and a 10–2000 character description", () => {
  const { options, draft } = freshState()
  let next = apply(
    draft,
    { type: "SET_STATUS", key: RICE_KEY, status: "HAS_ISSUE" },
    { type: "SET_STATUS", key: SOUP_KEY, status: "NO_ISSUE" },
  )
  let errors = validateAssessmentDraft(options, next)
  assert.equal(errors[errorKey.lots(RICE_KEY)], ASSESSMENT_MESSAGES.lotsRequired)
  assert.equal(errors[errorKey.description(RICE_KEY)], ASSESSMENT_MESSAGES.descriptionRequired)

  next = apply(
    next,
    { type: "SET_LOTS", key: RICE_KEY, ingredientLotIds: [LOT_PORK] },
    { type: "SET_DESCRIPTION", key: RICE_KEY, value: "   ngắn   " },
  )
  errors = validateAssessmentDraft(options, next)
  assert.equal(errors[errorKey.lots(RICE_KEY)], undefined)
  assert.equal(errors[errorKey.description(RICE_KEY)], ASSESSMENT_MESSAGES.descriptionMin)

  next = apply(next, { type: "SET_DESCRIPTION", key: RICE_KEY, value: "x".repeat(2001) })
  assert.equal(
    validateAssessmentDraft(options, next)[errorKey.description(RICE_KEY)],
    ASSESSMENT_MESSAGES.descriptionMax,
  )

  next = apply(next, { type: "SET_DESCRIPTION", key: RICE_KEY, value: "Thịt kho nhiễm khuẩn E.coli" })
  assert.deepEqual(validateAssessmentDraft(options, next), {})
})

test("lots that do not belong to the item's dish in that batch are rejected", () => {
  const { options, draft } = freshState()
  const next = apply(
    draft,
    { type: "SET_STATUS", key: RICE_KEY, status: "HAS_ISSUE" },
    { type: "SET_LOTS", key: RICE_KEY, ingredientLotIds: [LOT_VEG] },
    { type: "SET_DESCRIPTION", key: RICE_KEY, value: "Mô tả đủ dài cho kiểm tra" },
    { type: "SET_STATUS", key: SOUP_KEY, status: "NO_ISSUE" },
  )
  assert.equal(validateAssessmentDraft(options, next)[errorKey.lots(RICE_KEY)], ASSESSMENT_MESSAGES.lotsInvalid)
})

test("kitchen fault requires its own 10–2000 character description", () => {
  const { options, draft } = freshState()
  let next = apply(
    draft,
    { type: "SET_STATUS", key: RICE_KEY, status: "NO_ISSUE" },
    { type: "SET_STATUS", key: SOUP_KEY, status: "NO_ISSUE" },
    { type: "SET_KITCHEN_FAULT", key: LUNCH_KEY, checked: true },
  )
  assert.equal(validateAssessmentDraft(options, next)[errorKey.kitchen(LUNCH_KEY)], ASSESSMENT_MESSAGES.kitchenRequired)
  next = apply(next, { type: "SET_KITCHEN_DESCRIPTION", key: LUNCH_KEY, value: "Để thức ăn quá 4 giờ" })
  assert.deepEqual(validateAssessmentDraft(options, next), {})
})

test("serialization omits lots/description for NO_ISSUE, trims text, and lists only kitchen-fault meals", () => {
  const { options, draft } = freshState()
  const next = apply(
    draft,
    { type: "SET_STATUS", key: RICE_KEY, status: "HAS_ISSUE" },
    { type: "SET_LOTS", key: RICE_KEY, ingredientLotIds: [LOT_PORK, LOT_PORK, LOT_RICE] },
    { type: "SET_DESCRIPTION", key: RICE_KEY, value: "  Thịt có mùi lạ, mẫu dương tính  " },
    // Nhập lô rồi đổi sang "Không có vấn đề": draft giữ lại nhưng không gửi lên.
    { type: "SET_STATUS", key: SOUP_KEY, status: "HAS_ISSUE" },
    { type: "SET_LOTS", key: SOUP_KEY, ingredientLotIds: [LOT_VEG] },
    { type: "SET_STATUS", key: SOUP_KEY, status: "NO_ISSUE" },
    { type: "SET_KITCHEN_FAULT", key: LUNCH_KEY, checked: true },
    { type: "SET_KITCHEN_DESCRIPTION", key: LUNCH_KEY, value: " Bảo quản canh quá giờ " },
  )
  assert.deepEqual(next.items[SOUP_KEY].ingredientLotIds, [LOT_VEG])

  const result = serializeAssessmentDraft(options, next)
  assert.deepEqual(result.sampleAssessments, [
    {
      cookingBatchId: BATCH_A,
      dishId: DISH_RICE,
      status: "HAS_ISSUE",
      ingredientLotIds: [LOT_PORK, LOT_RICE],
      description: "Thịt có mùi lạ, mẫu dương tính",
    },
    { cookingBatchId: BATCH_B, dishId: DISH_SOUP, status: "NO_ISSUE" },
  ])
  assert.deepEqual(result.mealAssessments, [
    { mealDate: "2026-12-10", schoolMealId: MEAL_LUNCH, kitchenFaultDescription: "Bảo quản canh quá giờ" },
  ])
  assert.deepEqual(result.sampleKeys, [RICE_KEY, SOUP_KEY])
  assert.deepEqual(result.mealKeys, [LUNCH_KEY])
})

test("editing pre-fills existing assessments and kitchen fault, dropping lots no longer in scope", () => {
  const payload = structuredClone(OPTIONS_PAYLOAD)
  payload.hasResult = true
  payload.meals[0].kitchenFault = { description: "Bếp để nguội quá lâu" }
  payload.meals[0].items[0].assessment = {
    status: "HAS_ISSUE",
    ingredientLotIds: [LOT_PORK, "lot-removed"],
    description: "Thịt nhiễm khuẩn",
  }
  payload.meals[0].items[1].assessment = { status: "NO_ISSUE", ingredientLotIds: [], description: null }
  const options = normalizeAssessmentOptions(payload)
  const draft = createAssessmentDraft(options)
  assert.deepEqual(draft.items[RICE_KEY], {
    status: "HAS_ISSUE",
    ingredientLotIds: [LOT_PORK],
    description: "Thịt nhiễm khuẩn",
  })
  assert.equal(draft.items[SOUP_KEY].status, "NO_ISSUE")
  assert.deepEqual(draft.meals[LUNCH_KEY], { kitchenFault: true, description: "Bếp để nguội quá lâu" })
  assert.deepEqual(draft.meals[SNACK_KEY], { kitchenFault: false, description: "" })
})

test("reducer ignores unknown statuses and actions", () => {
  const { draft } = freshState()
  assert.equal(assessmentReducer(draft, { type: "SET_STATUS", key: RICE_KEY, status: "MAYBE" }), draft)
  assert.equal(assessmentReducer(draft, { type: "UNKNOWN" }), draft)
})

test("backend 400 field paths map back to the right item/meal and unmatched ones become general errors", () => {
  const indexMaps = { sampleKeys: [RICE_KEY, SOUP_KEY], mealKeys: [LUNCH_KEY] }
  const { errors, general } = mapAssessmentServerErrors(
    {
      "sampleAssessments.0.ingredientLotIds": "Lô không thuộc món.",
      "sampleAssessments[1].description": "Không gửi mô tả khi không có vấn đề.",
      "sampleAssessments.1": "Trùng mục.",
      "mealAssessments.0.kitchenFaultDescription": "Mô tả quá ngắn.",
      sampleAssessments: "Thiếu xác nhận cho 1 món.",
      resultSummary: "Bỏ qua: không thuộc phần xác nhận.",
    },
    indexMaps,
  )
  assert.equal(errors[errorKey.lots(RICE_KEY)], "Lô không thuộc món.")
  assert.equal(errors[errorKey.description(SOUP_KEY)], "Không gửi mô tả khi không có vấn đề.")
  assert.equal(errors[errorKey.item(SOUP_KEY)], "Trùng mục.")
  assert.equal(errors[errorKey.kitchen(LUNCH_KEY)], "Mô tả quá ngắn.")
  assert.deepEqual(general, ["Thiếu xác nhận cho 1 món."])
})

test("first invalid field is found in form order and resolves to a focusable DOM id", () => {
  const { options } = freshState()
  const errors = {
    [errorKey.kitchen(LUNCH_KEY)]: "x",
    [errorKey.description(SOUP_KEY)]: "x",
    [errorKey.status(RICE_KEY)]: "x",
  }
  const ordered = orderedErrorKeys(options, errors)
  assert.deepEqual(ordered, [errorKey.status(RICE_KEY), errorKey.description(SOUP_KEY), errorKey.kitchen(LUNCH_KEY)])
  assert.match(assessmentFieldId(ordered[0]), /^sa-status-[A-Za-z0-9_-]+$/)
  assert.match(assessmentFieldId(ordered[1]), /^sa-desc-/)
  assert.match(assessmentFieldId(ordered[2]), /^sa-kitchen-(?!toggle)/)
  assert.match(assessmentFieldId(errorKey.meal(LUNCH_KEY)), /^sa-kitchen-toggle-/)
  assert.match(assessmentFieldId(errorKey.lots(RICE_KEY)), /^sa-lots-/)
  assert.deepEqual(clearAssessmentErrors(errors, [errorKey.status(RICE_KEY)]), {
    [errorKey.kitchen(LUNCH_KEY)]: "x",
    [errorKey.description(SOUP_KEY)]: "x",
  })
})

test("meal conclusion preview: issue or kitchen fault → có vấn đề; all clear → không có vấn đề; otherwise incomplete", () => {
  const { options, draft } = freshState()
  const lunch = options.meals[0]

  let preview = previewMealConclusion(lunch, draft)
  assert.equal(preview.state, "INCOMPLETE")
  assert.equal(preview.label, "Chưa xác nhận đủ (0/2 món)")

  let next = apply(draft, { type: "SET_STATUS", key: RICE_KEY, status: "NO_ISSUE" })
  assert.equal(previewMealConclusion(lunch, next).state, "INCOMPLETE")

  next = apply(next, { type: "SET_STATUS", key: SOUP_KEY, status: "NO_ISSUE" })
  preview = previewMealConclusion(lunch, next)
  assert.equal(preview.state, "NO_ISSUE")
  assert.equal(preview.label, "Bữa ăn không có vấn đề")

  preview = previewMealConclusion(lunch, apply(next, { type: "SET_KITCHEN_FAULT", key: LUNCH_KEY, checked: true }))
  assert.equal(preview.state, "HAS_ISSUE")
  assert.equal(preview.label, "Bữa ăn có vấn đề")

  preview = previewMealConclusion(lunch, apply(draft, { type: "SET_STATUS", key: SOUP_KEY, status: "HAS_ISSUE" }))
  assert.equal(preview.state, "HAS_ISSUE")
  assert.equal(preview.issueCount, 1)
})

// ---------- D: truy xuất thực phẩm ----------

const FOOD_TRACE_ITEM = {
  ingredientName: "Thịt heo",
  lotCode: "FP-LO-00013",
  dishName: "Cơm thịt kho",
  cookingBatchCode: "MN-001",
  delivery: { code: "FP-DE-00021", deliveredAt: "2026-12-10T00:30:00.000Z" },
  supplier: { id: "sup-1", name: "Công ty Thực phẩm An Phát" },
  sourceFacility: { id: "src-1", name: "Trại heo Bình An", facilityCode: "CS-001" },
}

test("before a result every meal lists all items with no headline", () => {
  const trace = normalizeFoodTrace({
    hasResult: false,
    meals: [{ mealDate: "2026-12-10", schoolMealId: MEAL_LUNCH, mealName: "Bữa trưa", conclusion: null, kitchenFault: null, items: [FOOD_TRACE_ITEM] }],
  })
  const view = foodTraceMealView(trace.meals[0], trace.hasResult)
  assert.equal(view.mode, FOOD_TRACE_MODE.ALL_ITEMS)
  assert.equal(view.headline, null)
  assert.equal(view.items.length, 1)
})

test("after a result: NO_ISSUE shows a single line and no list", () => {
  const trace = normalizeFoodTrace({
    hasResult: true,
    meals: [{ mealDate: "2026-12-10", schoolMealId: MEAL_LUNCH, mealName: "Bữa trưa", conclusion: "NO_ISSUE", kitchenFault: null, items: [FOOD_TRACE_ITEM] }],
  })
  const view = foodTraceMealView(trace.meals[0], true)
  assert.equal(view.mode, FOOD_TRACE_MODE.NO_ISSUE)
  assert.equal(view.headline, FOOD_TRACE_TEXT.noIssue)
  assert.deepEqual(view.items, [])
})

test("after a result: kitchen-only meal shows the kitchen line and description without a list", () => {
  const trace = normalizeFoodTrace({
    hasResult: true,
    meals: [{ mealDate: "2026-12-10", schoolMealId: MEAL_LUNCH, mealName: "Bữa trưa", conclusion: "HAS_ISSUE", kitchenFault: { description: " Để canh qua đêm " }, items: [] }],
  })
  const view = foodTraceMealView(trace.meals[0], true)
  assert.equal(view.mode, FOOD_TRACE_MODE.KITCHEN_ONLY)
  assert.equal(view.headline, "Bữa ăn có vấn đề do chế biến hoặc bảo quản tại bếp")
  assert.equal(view.kitchenFault.description, "Để canh qua đêm")
  assert.deepEqual(view.items, [])
})

test("after a result: HAS_ISSUE lists problem ingredients, with the kitchen line only when there is a kitchen fault", () => {
  const withKitchen = normalizeFoodTrace({
    hasResult: true,
    meals: [{ mealDate: "2026-12-10", schoolMealId: MEAL_LUNCH, mealName: "Bữa trưa", conclusion: "HAS_ISSUE", kitchenFault: { description: "Bảo quản sai" }, items: [FOOD_TRACE_ITEM] }],
  })
  let view = foodTraceMealView(withKitchen.meals[0], true)
  assert.equal(view.mode, FOOD_TRACE_MODE.HAS_ISSUE)
  assert.equal(view.headline, FOOD_TRACE_TEXT.kitchenFault)
  assert.equal(view.items.length, 1)

  const lotsOnly = normalizeFoodTrace({
    hasResult: true,
    meals: [{ mealDate: "2026-12-10", schoolMealId: MEAL_LUNCH, mealName: "Bữa trưa", conclusion: "HAS_ISSUE", kitchenFault: null, items: [FOOD_TRACE_ITEM] }],
  })
  view = foodTraceMealView(lotsOnly.meals[0], true)
  assert.equal(view.mode, FOOD_TRACE_MODE.HAS_ISSUE)
  assert.equal(view.headline, null)
  const [item] = view.items
  assert.equal(formatDishBatch(item), "Cơm thịt kho · Mẻ MN-001")
  assert.equal(formatSourceFacility(item.sourceFacility), "Trại heo Bình An (CS-001)")
  assert.equal(item.delivery.code, "FP-DE-00021")
  assert.equal(item.supplier.name, "Công ty Thực phẩm An Phát")
  assert.equal(formatSourceFacility(null), null)
})

// ---------- C: cây truy xuất ----------

test("RETAINED_SAMPLE nodes expose text labels for sample and assessment status (top-level or meta fields)", () => {
  const stored = sampleNodeView({
    type: "RETAINED_SAMPLE",
    hasRetainedSample: true,
    retainedSampleStatus: "STORED",
    assessmentStatus: "HAS_ISSUE",
    assessmentDescription: "  Dương tính Salmonella ",
  })
  assert.equal(stored.sampleLabel, "Đã lưu mẫu")
  assert.equal(stored.assessmentLabel, "Có vấn đề")
  assert.equal(stored.assessmentTone, "danger")
  assert.equal(stored.description, "Dương tính Salmonella")

  const viaMeta = sampleNodeView({
    type: "RETAINED_SAMPLE",
    meta: { hasRetainedSample: true, retainedSampleStatus: "DISPOSED", assessmentStatus: "NO_ISSUE" },
  })
  assert.equal(viaMeta.sampleLabel, "Mẫu đã hủy")
  assert.equal(viaMeta.assessmentLabel, "Không có vấn đề")

  const missing = { type: "RETAINED_SAMPLE", label: "Mẫu", hasRetainedSample: false, assessmentStatus: null }
  assert.equal(sampleNodeView(missing).hasRetainedSample, false)
  assert.equal(sampleNodeView(missing).sampleLabel, "Không có mẫu lưu")
  assert.equal(sampleNodeView(missing).assessmentLabel, null)
  assert.equal(nodeTitle(missing), "Không có mẫu lưu")
})

test("MEAL nodes show the kitchen fault description only when kitchenFault is true", () => {
  assert.deepEqual(mealNodeView({ type: "MEAL", kitchenFault: true, kitchenFaultDescription: "Nấu chưa chín" }), {
    kitchenFault: true,
    label: "Lỗi chế biến/bảo quản tại bếp",
    description: "Nấu chưa chín",
  })
  assert.equal(mealNodeView({ type: "MEAL", kitchenFault: null }).kitchenFault, false)
  assert.equal(mealNodeView({ type: "MEAL", kitchenFault: false, kitchenFaultDescription: "x" }).description, null)
})

test("red only follows backend `flagged === true` for filtering and connectors", () => {
  const tree = [
    {
      type: "COOKING_BATCH",
      id: "b1",
      flagged: true,
      children: [
        { type: "RETAINED_SAMPLE", id: "s1", flagged: true, children: [{ type: "INGREDIENT_LOT", id: "l1", flagged: true, children: [] }] },
        { type: "RETAINED_SAMPLE", id: "s2", flagged: "yes", children: [] },
        { type: "RETAINED_SAMPLE", id: "s3", flagged: false, children: [] },
      ],
    },
  ]
  const filtered = filterFlaggedBranches(tree)
  assert.equal(filtered[0].children.length, 1)
  assert.equal(filtered[0].children[0].id, "s1")
  assert.equal(hasFlaggedNode(tree), true)
  assert.equal(hasFlaggedNode([{ type: "CLASS", id: "c", flagged: false, children: [] }]), false)

  const siblings = tree[0].children
  assert.equal(computeSiblingConnectorVars(siblings, 0)["--org-stem"], LINE_FLAGGED)
  assert.equal(computeSiblingConnectorVars(siblings, 1)["--org-stem"], LINE_NORMAL)
  assert.equal(collectAllPaths(tree).length, 5)
})

test("zoom stays within bounds and the tier text includes the sample tier", () => {
  assert.equal(clampZoom(10), MAX_ZOOM)
  assert.equal(clampZoom(0), MIN_ZOOM)
  assert.equal(clampZoom(Infinity), MAX_ZOOM)
  assert.equal(clampZoom("abc"), 1)
  assert.equal(clampZoom(1.234), 1.23)
  assert.match(TRACE_TIERS_TEXT, /Mẻ nấu → Mẫu lưu → Lô nguyên liệu/)
})

// ---------- F: trang quyết định chế tài của NCC ----------

test("supplier decision labels never fall back to incident data and the status filter defaults to ACTIVE", () => {
  assert.equal(getDecisionActionMeta("SUSPEND_SOURCE").label, "Đình chỉ nguồn cung")
  assert.equal(getDecisionActionMeta("PAUSE_INTAKE").label, "Tạm dừng nhận đơn")
  assert.equal(getDecisionActionMeta("LOCK_ACCOUNT").label, "Khóa tài khoản")
  assert.deepEqual(getDecisionStatusMeta("ACTIVE"), { label: "Đang hiệu lực", tone: "danger" })
  assert.deepEqual(getDecisionStatusMeta("LIFTED"), { label: "Đã gỡ", tone: "muted" })
  assert.equal(getTargetTypeLabel("SOURCE_FACILITY"), "Nguồn cung")
  assert.equal(getTargetTypeLabel("SUPPLIER"), "Nhà cung cấp")
  assert.equal(
    formatDecisionTarget({ type: "SOURCE_FACILITY", id: "f", name: "Trại heo Bình An", facilityCode: "CS-001" }),
    "Trại heo Bình An (CS-001)",
  )
  assert.equal(
    formatDecisionTarget({ type: "SUPPLIER", id: "s", name: "An Phát", facilityCode: "ignored" }),
    "An Phát",
  )
  assert.equal(normalizeStatusFilter("LIFTED"), DECISION_STATUS_FILTER.LIFTED)
  assert.equal(normalizeStatusFilter("ANYTHING"), DECISION_STATUS_FILTER.ACTIVE)
})
