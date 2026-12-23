import assert from "node:assert/strict"
import test from "node:test"
import {
  ASSESSMENT_MESSAGES,
  assessmentFieldId,
  assessmentReducer,
  buildItemKey,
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
  clampZoom,
  collectAllPaths,
  collectTreeMarks,
  extractCulpritCandidatesFromTree,
  getTraceEmptyText,
  getTraceTabs,
  getTraceVisibility,
  getTreeRoots,
  MAX_ZOOM,
  mealNodeDate,
  MIN_ZOOM,
  nodeLotCodes,
  nodeTitle,
  sampleNodeView,
  TRACE_TAB,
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
      items: [],
    },
  ],
}

const RICE_KEY = buildItemKey(BATCH_A, DISH_RICE)
const SOUP_KEY = buildItemKey(BATCH_B, DISH_SOUP)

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

test("serialization omits lots/description for NO_ISSUE, and trims text", () => {
  const { options, draft } = freshState()
  const next = apply(
    draft,
    { type: "SET_STATUS", key: RICE_KEY, status: "HAS_ISSUE" },
    { type: "SET_LOTS", key: RICE_KEY, ingredientLotIds: [LOT_PORK, LOT_PORK, LOT_RICE] },
    { type: "SET_DESCRIPTION", key: RICE_KEY, value: "  Thịt có mùi lạ, mẫu dương tính  " },
    // Nhập lô rồi đổi sang "Không phải nguyên nhân": draft giữ lại nhưng không gửi lên.
    { type: "SET_STATUS", key: SOUP_KEY, status: "HAS_ISSUE" },
    { type: "SET_LOTS", key: SOUP_KEY, ingredientLotIds: [LOT_VEG] },
    { type: "SET_STATUS", key: SOUP_KEY, status: "NO_ISSUE" },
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
  assert.deepEqual(result.sampleKeys, [RICE_KEY, SOUP_KEY])
  assert.equal("mealAssessments" in result, false)
})

test("editing pre-fills existing assessments, dropping lots no longer in scope", () => {
  const payload = structuredClone(OPTIONS_PAYLOAD)
  payload.hasResult = true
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
})

test("reducer ignores unknown statuses and actions", () => {
  const { draft } = freshState()
  assert.equal(assessmentReducer(draft, { type: "SET_STATUS", key: RICE_KEY, status: "MAYBE" }), draft)
  assert.equal(assessmentReducer(draft, { type: "UNKNOWN" }), draft)
})

test("backend 400 field paths map back to the right item and unmatched ones become general errors", () => {
  const indexMaps = { sampleKeys: [RICE_KEY, SOUP_KEY] }
  const { errors, general } = mapAssessmentServerErrors(
    {
      "sampleAssessments.0.ingredientLotIds": "Lô không thuộc món.",
      "sampleAssessments[1].description": "Không gửi mô tả khi không phải nguyên nhân.",
      "sampleAssessments.1": "Trùng mục.",
      sampleAssessments: "Thiếu xác nhận cho 1 món.",
      resultSummary: "Bỏ qua: không thuộc phần xác nhận.",
    },
    indexMaps,
  )
  assert.equal(errors[errorKey.lots(RICE_KEY)], "Lô không thuộc món.")
  assert.equal(errors[errorKey.description(SOUP_KEY)], "Không gửi mô tả khi không phải nguyên nhân.")
  assert.equal(errors[errorKey.item(SOUP_KEY)], "Trùng mục.")
  assert.deepEqual(general, ["Thiếu xác nhận cho 1 món."])
})

test("first invalid field is found in form order and resolves to a focusable DOM id", () => {
  const { options } = freshState()
  const errors = {
    [errorKey.description(SOUP_KEY)]: "x",
    [errorKey.status(RICE_KEY)]: "x",
  }
  const ordered = orderedErrorKeys(options, errors)
  assert.deepEqual(ordered, [errorKey.status(RICE_KEY), errorKey.description(SOUP_KEY)])
  assert.match(assessmentFieldId(ordered[0]), /^sa-status-[A-Za-z0-9_-]+$/)
  assert.match(assessmentFieldId(ordered[1]), /^sa-desc-/)
  assert.match(assessmentFieldId(errorKey.lots(RICE_KEY)), /^sa-lots-/)
  assert.deepEqual(clearAssessmentErrors(errors, [errorKey.status(RICE_KEY)]), {
    [errorKey.description(SOUP_KEY)]: "x",
  })
})

test("meal conclusion preview: any causal sample → bữa ăn nguyên nhân; all clear → không phải; otherwise incomplete", () => {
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
  assert.equal(preview.label, "Không phải bữa ăn nguyên nhân")

  preview = previewMealConclusion(lunch, apply(draft, { type: "SET_STATUS", key: SOUP_KEY, status: "HAS_ISSUE" }))
  assert.equal(preview.state, "HAS_ISSUE")
  assert.equal(preview.label, "Bữa ăn nguyên nhân")
  assert.equal(preview.issueCount, 1)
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
  assert.equal(stored.assessmentLabel, "Nguyên nhân")
  assert.equal(stored.assessmentTone, "danger")
  assert.equal(stored.description, "Dương tính Salmonella")

  const viaMeta = sampleNodeView({
    type: "RETAINED_SAMPLE",
    meta: { hasRetainedSample: true, retainedSampleStatus: "DISPOSED", assessmentStatus: "NO_ISSUE" },
  })
  assert.equal(viaMeta.sampleLabel, "Mẫu đã hủy")
  assert.equal(viaMeta.assessmentLabel, "Không phải nguyên nhân")

  const missing = { type: "RETAINED_SAMPLE", label: "Mẫu", hasRetainedSample: false, assessmentStatus: null }
  assert.equal(sampleNodeView(missing).hasRetainedSample, false)
  assert.equal(sampleNodeView(missing).sampleLabel, "Không có mẫu lưu")
  assert.equal(sampleNodeView(missing).assessmentLabel, null)
  assert.equal(nodeTitle(missing), "Không có mẫu lưu")
})

test("meal nodes keep the date as its own field instead of joining it to the name", () => {
  const meal = {
    type: "MEAL",
    label: "Bữa trưa (2026-12-10)",
    meta: { mealName: "Bữa trưa", mealDate: "2026-12-10" },
  }
  assert.equal(nodeTitle(meal), "Bữa trưa")
  assert.equal(mealNodeDate(meal), "10/12/2026")
  assert.equal(nodeTitle({ type: "MEAL", label: "LUNCH (2026-12-10)", meta: { mealName: null } }), "LUNCH (2026-12-10)")
  assert.equal(mealNodeDate({ type: "MEAL" }), null)
})

test("legend marks reflect only what is present on the tree", () => {
  const plain = [{ type: "CLASS", id: "c", children: [{ type: "MEAL", id: "m", children: [] }] }]
  assert.deepEqual(collectTreeMarks(plain), { flagged: false, noSample: false, suspended: false })
  const marked = [
    {
      type: "COOKING_BATCH",
      id: "b",
      flagged: true,
      children: [
        { type: "RETAINED_SAMPLE", id: "s", hasRetainedSample: false, children: [] },
        { type: "SOURCE_FACILITY", id: "f", suspended: true, children: [] },
      ],
    },
  ]
  assert.deepEqual(collectTreeMarks(marked), { flagged: true, noSample: true, suspended: true })
})

test("sample roots are titled by dish and expose batch and sampling time as separate fields", () => {
  const root = {
    type: "RETAINED_SAMPLE",
    label: "Mẫu lưu — Đã lưu",
    hasRetainedSample: true,
    retainedSampleStatus: "STORED",
    meta: { dishName: "Thịt kho", batchCode: "FP-CB-00001", sampledAt: "2026-12-10T04:00:00.000Z" },
  }
  assert.equal(nodeTitle(root), "Thịt kho")
  const view = sampleNodeView(root)
  assert.equal(view.batchCode, "FP-CB-00001")
  assert.equal(view.sampledAt, "2026-12-10T04:00:00.000Z")
  assert.equal(view.sampleLabel, "Đã lưu mẫu")
})

test("before the result there is one tree and no tabs; after it each tab reads its own tree", () => {
  const pending = {
    culpritsVisible: false,
    snapshotVersion: 1,
    investigationTree: [{ type: "CLASS", id: "c", children: [] }],
    affectedClassTree: [],
    violatingLotTree: [],
  }
  assert.deepEqual(getTraceTabs(pending), [])
  assert.deepEqual(getTraceTabs(null), [])
  assert.equal(getTreeRoots(pending, TRACE_TAB.INVESTIGATION)[0].type, "CLASS")

  const data = {
    culpritsVisible: true,
    snapshotVersion: 1,
    affectedClassTree: [{ type: "RETAINED_SAMPLE", id: "s", children: [] }],
    violatingLotTree: [],
  }
  assert.equal(getTreeRoots(data, TRACE_TAB.CLASSES).length, 1)
  assert.deepEqual(getTreeRoots(data, TRACE_TAB.LOTS), [])
  assert.deepEqual(getTreeRoots(null, TRACE_TAB.CLASSES), [])
  assert.deepEqual(getTraceTabs(data).map(tab => tab.label), ["Lớp liên đới", "Lô vi phạm"])
  assert.equal(getTraceEmptyText(data), "Kết quả kiểm tra không xác định mẫu lưu nào là nguyên nhân")
  assert.equal(getTraceEmptyText({ ...data, snapshotVersion: null }), "Chưa có dữ liệu truy xuất")
  assert.equal(getTraceEmptyText({ ...data, culpritsVisible: false }), "Chưa có dữ liệu truy xuất")
})

test("school roles wait for the published result; ATTP always sees the trees; cancelled incidents show nothing", () => {
  const base = { isAuthority: false, hasResult: false, isCancelled: false }
  assert.equal(getTraceVisibility(base), "WAITING")
  assert.equal(getTraceVisibility({ ...base, hasResult: true }), "VISIBLE")
  assert.equal(getTraceVisibility({ ...base, isAuthority: true }), "VISIBLE")
  assert.equal(getTraceVisibility({ ...base, isCancelled: true }), "HIDDEN")
})

test("enforcement candidates come from the lot tree with the supplier of each source", () => {
  const tree = [
    {
      type: "RETAINED_SAMPLE",
      id: "s",
      flagged: true,
      children: [
        {
          type: "INGREDIENT",
          id: "i",
          label: "Thịt heo",
          flagged: true,
          lots: [{ id: "l1", lotCode: "LO-01" }, { id: "l2", lotCode: "LO-02" }],
          children: [
            {
              type: "SUPPLIER",
              id: "n",
              label: "NCC A",
              children: [{ type: "SOURCE_FACILITY", id: "f", label: "Trại B", suspended: true, children: [] }],
            },
          ],
        },
      ],
    },
  ]
  const candidates = extractCulpritCandidatesFromTree(tree)
  assert.deepEqual(candidates.map(item => item.nodeType), ["SUPPLIER", "SOURCE_FACILITY"])
  assert.equal(candidates[1].supplierId, "n")
  assert.equal(candidates[1].supplierName, "NCC A")
  assert.equal(candidates[1].suspended, true)
  assert.deepEqual(nodeLotCodes(tree[0].children[0]), ["LO-01", "LO-02"])
  assert.deepEqual(nodeLotCodes({ type: "SUPPLIER" }), [])
  assert.equal(collectAllPaths(tree).length, 4)
})

test("zoom stays within bounds", () => {
  assert.equal(clampZoom(10), MAX_ZOOM)
  assert.equal(clampZoom(0), MIN_ZOOM)
  assert.equal(clampZoom(Infinity), MAX_ZOOM)
  assert.equal(clampZoom("abc"), 1)
  assert.equal(clampZoom(1.234), 1.23)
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
