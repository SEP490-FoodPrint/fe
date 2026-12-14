import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { AxiosError } from "axios"
import { createServer } from "vite"

const INCIDENT_ID = "00000000-0000-4000-8000-000000000901"
const INSPECTION_ID = "00000000-0000-4000-8000-000000000902"
const BATCH_ID = "00000000-0000-4000-8000-000000000903"
const DISH_ID = "00000000-0000-4000-8000-000000000904"
const LOT_ID = "00000000-0000-4000-8000-000000000905"
const MEAL_ID = "00000000-0000-4000-8000-000000000906"

const success = (data, statusCode = 200) => ({
  success: true,
  statusCode,
  message: "Thành công",
  data,
})

let server
let http
let IncidentService
let IncidentServiceModule
let EnforcementService
let MenuItemModule
let RolesModule
let UtilsModule
let AssessmentModel

let requests = []
let respond = () => success({})

const savedWindow = globalThis.window

before(async () => {
  server = await createServer({
    cacheDir: "/tmp/foodprint-incident-v2-1-tests-vite",
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, entries: [] },
    appType: "custom",
  })

  globalThis.window = {
    location: { replace: () => assert.fail("Unexpected navigation redirect") },
  }

  http = (await server.ssrLoadModule("/src/services/01_axios/index.js")).default
  IncidentServiceModule = await server.ssrLoadModule("/src/services/FoodSafetyIncidentService/index.js")
  IncidentService = IncidentServiceModule.default
  EnforcementService = (await server.ssrLoadModule("/src/services/SupplierEnforcementService/index.js")).default
  MenuItemModule = await server.ssrLoadModule("/src/router/MenuItem.jsx")
  RolesModule = await server.ssrLoadModule("/src/constants/roles.js")
  UtilsModule = await server.ssrLoadModule("/src/lib/utils.jsx")
  AssessmentModel = await server.ssrLoadModule(
    "/src/pages/COMMON/FoodSafetyIncidents/components/sampleAssessmentModel.js",
  )

  http.defaults.adapter = async config => {
    requests.push(config)
    const payload = await respond(config)
    if (payload instanceof Error) throw payload
    return {
      status: payload?.statusCode || 200,
      statusText: "OK",
      headers: {},
      config,
      data: payload,
    }
  }
})

beforeEach(() => {
  requests = []
  respond = () => success({})
})

after(async () => {
  if (savedWindow === undefined) delete globalThis.window
  else globalThis.window = savedWindow
  await server?.close()
})

test("recordInspectionResult posts multipart with JSON-string assessments and no culprit fields", async () => {
  const sampleAssessments = [
    {
      cookingBatchId: BATCH_ID,
      dishId: DISH_ID,
      status: "HAS_ISSUE",
      ingredientLotIds: [LOT_ID],
      description: "Mẫu thịt dương tính",
    },
  ]
  const mealAssessments = [
    { mealDate: "2026-12-10", schoolMealId: MEAL_ID, kitchenFaultDescription: "Bảo quản quá giờ" },
  ]
  const file = new File(["%PDF-1.4"], "bien-ban.pdf", { type: "application/pdf" })
  respond = () => success({ id: INSPECTION_ID }, 201)

  const result = await IncidentService.recordInspectionResult(INCIDENT_ID, INSPECTION_ID, {
    resultSummary: "Kết luận: thịt kho nhiễm khuẩn",
    files: [file],
    sampleAssessments,
    mealAssessments,
  })

  assert.deepEqual(result, { id: INSPECTION_ID })
  assert.equal(requests.length, 1)
  const [request] = requests
  assert.equal(request.method, "post")
  assert.equal(request.url, `/food-safety-incidents/${INCIDENT_ID}/inspections/${INSPECTION_ID}/result`)
  assert.ok(request.data instanceof FormData)
  assert.equal(request.data.get("resultSummary"), "Kết luận: thịt kho nhiễm khuẩn")
  assert.deepEqual(JSON.parse(request.data.get("sampleAssessments")), sampleAssessments)
  assert.deepEqual(JSON.parse(request.data.get("mealAssessments")), mealAssessments)
  assert.equal(request.data.getAll("files").length, 1)
  assert.equal(request.data.has("atFaultSupplierIds"), false)
  assert.equal(request.data.has("culprits"), false)
  assert.equal(request.notifyOnError, false)
})

test("recordInspectionResult sends an empty mealAssessments array when no kitchen fault is chosen", async () => {
  const file = new File(["x"], "anh.png", { type: "image/png" })
  await IncidentService.recordInspectionResult(INCIDENT_ID, INSPECTION_ID, {
    resultSummary: "Không phát hiện vấn đề",
    files: [file],
    sampleAssessments: [{ cookingBatchId: BATCH_ID, dishId: DISH_ID, status: "NO_ISSUE" }],
  })
  assert.equal(requests[0].data.get("mealAssessments"), "[]")
})

test("the culprit endpoint helper is removed from the incident service", () => {
  assert.equal(IncidentService.updateCulprits, undefined)
  assert.equal(IncidentServiceModule.updateCulprits, undefined)
})

test("sample assessment options, update and food trace hit the v2.1 endpoints", async () => {
  respond = config =>
    success(
      config.url.endsWith("/food-trace")
        ? { hasResult: true, meals: [] }
        : { editable: true, hasResult: true, meals: [] },
    )

  const options = await IncidentService.getSampleAssessmentOptions(INCIDENT_ID)
  assert.deepEqual(options, { editable: true, hasResult: true, meals: [] })
  assert.equal(requests[0].method, "get")
  assert.equal(requests[0].url, `/food-safety-incidents/${INCIDENT_ID}/sample-assessment-options`)

  const body = {
    sampleAssessments: [{ cookingBatchId: BATCH_ID, dishId: DISH_ID, status: "NO_ISSUE" }],
    mealAssessments: [],
  }
  await IncidentService.updateSampleAssessments(INCIDENT_ID, body)
  assert.equal(requests[1].method, "put")
  assert.equal(requests[1].url, `/food-safety-incidents/${INCIDENT_ID}/sample-assessments`)
  assert.deepEqual(JSON.parse(requests[1].data), body)

  const trace = await IncidentService.getFoodTrace(INCIDENT_ID)
  assert.deepEqual(trace, { hasResult: true, meals: [] })
  assert.equal(requests[2].url, `/food-safety-incidents/${INCIDENT_ID}/food-trace`)
})

test("a 400 from the update endpoint maps field errors back onto form items", async () => {
  respond = config => {
    const response = {
      status: 400,
      statusText: "Bad Request",
      headers: {},
      config,
      data: {
        success: false,
        message: "Dữ liệu không hợp lệ",
        error: {
          code: "VALIDATION_ERROR",
          fields: [
            { field: "sampleAssessments.0.description", message: "Mô tả cần ít nhất 10 ký tự." },
            { field: "mealAssessments.0.kitchenFaultDescription", message: "Mô tả lỗi bếp quá ngắn." },
          ],
        },
      },
    }
    return new AxiosError("Bad Request", "ERR_BAD_REQUEST", config, null, response)
  }

  const parsed = await IncidentService.updateSampleAssessments(INCIDENT_ID, {
    sampleAssessments: [],
    mealAssessments: [],
  }).then(
    () => assert.fail("expected rejection"),
    error => IncidentServiceModule.extractApiError(error),
  )
  assert.equal(parsed.status, 400)

  const itemKey = AssessmentModel.buildItemKey(BATCH_ID, DISH_ID)
  const mealKey = AssessmentModel.buildMealKey("2026-12-10", MEAL_ID)
  const { errors, general } = AssessmentModel.mapAssessmentServerErrors(parsed.fields, {
    sampleKeys: [itemKey],
    mealKeys: [mealKey],
  })
  assert.equal(errors[AssessmentModel.errorKey.description(itemKey)], "Mô tả cần ít nhất 10 ký tự.")
  assert.equal(errors[AssessmentModel.errorKey.kitchen(mealKey)], "Mô tả lỗi bếp quá ngắn.")
  assert.deepEqual(general, [])
})

test("listMyActions calls /supplier-enforcement-actions/mine with status and pagination", async () => {
  const item = {
    id: "act-1",
    actionType: "SUSPEND_SOURCE",
    target: { type: "SOURCE_FACILITY", id: "src-1", name: "Trại heo Bình An", facilityCode: "CS-001" },
    reason: "Lô thịt nhiễm khuẩn",
    effectiveAt: "2026-12-11T02:00:00.000Z",
    liftedAt: null,
    status: "ACTIVE",
  }
  respond = () => success({ items: [item], pagination: { page: 2, limit: 20, hasNext: true } })

  const result = await EnforcementService.listMyActions({ status: "ACTIVE", page: 2, limit: 20 })
  assert.equal(requests[0].method, "get")
  assert.equal(requests[0].url, "/supplier-enforcement-actions/mine")
  assert.deepEqual(requests[0].params, { page: 2, limit: 20, status: "ACTIVE" })
  assert.deepEqual(result, { items: [item], pagination: { page: 2, limit: 20, hasNext: true } })

  await EnforcementService.listMyActions({ status: "WHATEVER", page: -1, limit: 999 })
  assert.deepEqual(requests[1].params, { page: 1, limit: 20 })
})

test("supplier menu exposes Quyết định chế tài to supplier admin and staff behind view_own", () => {
  const { ROLES } = RolesModule
  const { hasPermission } = UtilsModule
  const entry = MenuItemModule.MenuItemSupplier().find(
    item => item.key === "/supplier/enforcement-decisions",
  )
  assert.ok(entry)
  assert.equal(entry.label, "Quyết định chế tài")
  assert.equal(entry.permission, "supplier_enforcement.view_own")
  assert.equal(hasPermission(entry.roles, ROLES.INGREDIENT_SUPPLIER_ADMIN), true)
  assert.equal(hasPermission(entry.roles, ROLES.INGREDIENT_SUPPLIER_STAFF), true)
  assert.equal(hasPermission(entry.roles, ROLES.SYSTEM_ADMIN), false)
})
