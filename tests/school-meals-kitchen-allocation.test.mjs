import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"
import viteConfig from "../vite.config.js"

let server

before(async () => {
  server = await createServer({
    ...viteConfig,
    configFile: false,
    plugins: [],
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
    optimizeDeps: { noDiscovery: true, entries: [] },
  })
})

after(async () => {
  await server?.close()
})

const twoMeals = [
  { id: "m1", code: "LUNCH", name: "Bữa trưa", sortOrder: 1, isActive: true, isDefault: true, inUse: true },
  { id: "m2", code: "AFTERNOON", name: "Bữa xế", sortOrder: 2, isActive: true, isDefault: true, inUse: true },
]

const configuredMeals = [
  { id: "m3", code: "MEAL_3", name: "Bữa phụ sáng", sortOrder: 1, isActive: true, isDefault: false, inUse: true },
  { id: "m1", code: "LUNCH", name: "Bữa trưa", sortOrder: 2, isActive: true, isDefault: true, inUse: true },
  { id: "m2", code: "AFTERNOON", name: "Bữa xế", sortOrder: 3, isActive: true, isDefault: true, inUse: true },
]

test("TC19-33: Kitchen and MealAllocation adapters preserve 2-meal output and support MEAL_3 in configured order", async () => {
  const { adaptCookingBatch, adaptBatchDetail, batchQuery, buildPlanBatchPayload } = await server.ssrLoadModule(
    "/src/services/KitchenService/adapter.js",
  )
  const { adaptRecentAllocations } = await server.ssrLoadModule(
    "/src/services/MealAllocationService/adapter.js",
  )
  const { orderMealCodes } = await server.ssrLoadModule("/src/utils/schoolMeals.js")
  const { kitchenProgressAlerts } = await server.ssrLoadModule("/src/utils/kitchenProgress.js")

  // 1. Dữ liệu hai bữa hiện tại cho cùng kết quả như trước
  const legacyBatch = {
    id: "b-lunch",
    batchCode: "CB-001",
    mealType: "LUNCH",
    plannedPortions: 100,
    status: "CONFIRMED",
    MenuDay: { menuDate: "2026-12-04" },
    dishes: [{ dishId: "d1", name: "Cơm gà", plannedPortions: 100 }],
  }
  const adaptedLegacy = adaptCookingBatch(legacyBatch, twoMeals)
  assert.equal(adaptedLegacy.mealLabel, "Bữa trưa")
  assert.equal(adaptedLegacy.timeTag, "04/12/2026 · Bữa trưa")

  const legacyAllocations = adaptRecentAllocations(
    {
      distribution: {
        status: "READY",
        demands: [
          { id: "1", className: "1A", mealType: "LUNCH", requiredPortions: 30, allocatedPortions: 30, allocationStatus: "ALLOCATED" },
          { id: "2", className: "1B", mealType: "AFTERNOON", requiredPortions: 25, allocatedPortions: 0, allocationStatus: null },
        ],
      },
    },
    twoMeals,
  )
  assert.deepEqual(legacyAllocations.map((r) => r.timeTag), ["Bữa trưa", "Bữa xế"])

  // Tạo mẻ với mealType: "MEAL_3" gửi đúng MEAL_3
  assert.deepEqual(
    buildPlanBatchPayload({ id: "d3", dishId: "dish-3", menuDayId: "md-1", mealType: "MEAL_3" }, "ALL"),
    { dishId: "dish-3", menuDayId: "md-1", mealType: "MEAL_3" },
  )
  assert.deepEqual(
    buildPlanBatchPayload({ id: "d2", dishId: "dish-2", menuDayId: "md-1" }, "MEAL_3"),
    { dishId: "dish-2", menuDayId: "md-1", mealType: "MEAL_3" },
  )
  assert.equal(buildPlanBatchPayload({ id: "d2", menuDayId: "md-1" }, "ALL").mealType, "")

  // 2. Dữ liệu có MEAL_3 ("Bữa phụ sáng") giữ đủ 3 bữa đúng thứ tự cấu hình và tên
  assert.deepEqual(
    orderMealCodes(["AFTERNOON", "LUNCH", "MEAL_3"], configuredMeals),
    ["MEAL_3", "LUNCH", "AFTERNOON"],
  )

  const meal3Batch = {
    id: "b-meal3",
    batchCode: "CB-003",
    mealType: "MEAL_3",
    mealName: "Bữa phụ sáng",
    plannedPortions: 80,
    status: "COMPLETED",
    MenuDay: { menuDate: "2026-12-04" },
    dishes: [{ dishId: "d3", name: "Cháo yến mạch", plannedPortions: 80 }],
  }
  assert.equal(adaptCookingBatch(meal3Batch, configuredMeals).mealLabel, "Bữa phụ sáng")
  assert.equal(adaptBatchDetail(meal3Batch, configuredMeals).mealType, "Bữa phụ sáng")
  assert.equal(batchQuery({ mealType: "MEAL_3" }).mealType, "MEAL_3")

  const threeMealAllocations = adaptRecentAllocations(
    {
      distribution: {
        status: "READY",
        demands: [
          { id: "1", className: "1A", mealType: "MEAL_3", mealName: "Bữa phụ sáng", requiredPortions: 30, allocatedPortions: 30, allocationStatus: "ALLOCATED" },
          { id: "2", className: "1A", mealType: "LUNCH", mealName: "Bữa trưa", requiredPortions: 30, allocatedPortions: 30, allocationStatus: "ALLOCATED" },
          { id: "3", className: "1A", mealType: "AFTERNOON", mealName: "Bữa xế", requiredPortions: 30, allocatedPortions: 30, allocationStatus: "ALLOCATED" },
        ],
      },
    },
    configuredMeals,
  )
  assert.deepEqual(threeMealAllocations.map((r) => r.timeTag), ["Bữa phụ sáng", "Bữa trưa", "Bữa xế"])

  // 3. Mã mới có cảnh báo theo giờ phát và nhắc lưu mẫu với đúng tên bữa.
  const alerts = kitchenProgressAlerts(
    {
      menus: [
        {
          menuId: "menu-1",
          isSchoolWide: true,
          meals: [
            {
              mealType: "MEAL_3",
              mealName: "Bữa phụ sáng",
              status: "COOKED_NO_SAMPLE",
              notStarted: 1,
              cooking: 0,
              cookedNoSample: 1,
              dishCount: 2,
              pendingDishes: [{ name: "Cháo", status: "COOKED_NO_SAMPLE" }],
            },
          ],
        },
      ],
    },
    [{ ...configuredMeals.find((meal) => meal.code === "MEAL_3"), servingStart: "09:00" }],
    Date.UTC(2026, 11, 4, 8, 0),
    configuredMeals,
  )
  assert.deepEqual(alerts.map((alert) => alert.level), ["danger", "sample"])
  // Quá giờ: chỉ nêu trạng thái nấu của khối, không kèm "Đã qua giờ bắt đầu phát …".
  assert.equal(alerts[0].text, "Toàn trường còn 1/2 món chưa nấu xong.")
  assert.match(alerts[1].text, /Bữa phụ sáng/)
})

test("TC19-34: Allocation waiting status displays blockedByMealCode/blockedByMealName and preserves legacy blockedByLunch", async () => {
  const React = await import("react")
  const { renderToStaticMarkup } = await import("react-dom/server")
  const { default: AllocationDetails, distributionBlockMessage } = await server.ssrLoadModule(
    "/src/pages/SCHOOL/KitchenMealAllocation/component/AllocationDetails.jsx",
  )

  // 1. blockedByMealCode + blockedByMealName (BE trả message hoặc không)
  const blockedByMeal3 = {
    mealType: "LUNCH",
    mealName: "Bữa trưa",
    status: "WAITING",
    distributedAt: null,
    blockedByLunch: false,
    blockedByMealCode: "MEAL_3",
    blockedByMealName: "Bữa phụ sáng",
    message: "Cần xác nhận giao Bữa phụ sáng trước.",
    hasUnappliedDrafts: false,
  }
  assert.equal(
    distributionBlockMessage(blockedByMeal3, configuredMeals),
    "Cần xác nhận giao Bữa phụ sáng trước.",
  )
  assert.equal(
    distributionBlockMessage({ ...blockedByMeal3, message: "" }, configuredMeals),
    "Cần xác nhận giao Bữa phụ sáng trước.",
  )

  const htmlMeal3 = renderToStaticMarkup(
    React.createElement(AllocationDetails, {
      data: {
        mealDistribution: [
          { mealType: "MEAL_3", mealName: "Bữa phụ sáng", status: "READY" },
          blockedByMeal3,
        ],
        distribution: { demands: [] },
        batches: [],
      },
      meals: configuredMeals,
      activeMeals: configuredMeals,
      meal: "LUNCH",
      onMealChange: () => {},
      onConfirm: () => {},
      onDiscard: () => {},
    }),
  )
  assert.match(htmlMeal3, /Cần xác nhận giao Bữa phụ sáng trước\./)
  assert.match(htmlMeal3, /Bữa phụ sáng/)

  // 2. Dữ liệu cũ chỉ có blockedByLunch: true vẫn hiển thị như trước
  const legacyBlocked = {
    mealType: "AFTERNOON",
    status: "WAITING",
    blockedByLunch: true,
    message: "Cần xác nhận giao bữa trưa trước.",
  }
  assert.equal(distributionBlockMessage(legacyBlocked), "Cần xác nhận giao bữa trưa trước.")

  const htmlLegacy = renderToStaticMarkup(
    React.createElement(AllocationDetails, {
      data: {
        mealDistribution: [
          { mealType: "LUNCH", status: "READY" },
          legacyBlocked,
        ],
        distribution: { demands: [] },
        batches: [],
      },
      meal: "AFTERNOON",
      onMealChange: () => {},
      onConfirm: () => {},
      onDiscard: () => {},
    }),
  )
  assert.match(htmlLegacy, /Cần xác nhận giao bữa trưa trước\./)
})
