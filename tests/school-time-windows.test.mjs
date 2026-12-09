import assert from "node:assert/strict"
import test from "node:test"
import {
  MESSAGES,
  SCHOOL_PROCESSES,
  buildPayload,
  fieldKey,
  hasAnyConfigured,
  isFormChanged,
  labelsFrom,
  parseSaveError,
  sectionStatus,
  serverFieldErrors,
  shelfDaysStatus,
  toForm,
  validateForm,
} from "../src/pages/SCHOOL/MealServingTimes/component/timeWindowConfig.js"

const response = (overrides = {}, dryStockMinShelfDays = null) => ({
  windows: SCHOOL_PROCESSES.map(process => ({
    process,
    label: `Nhãn ${process}`,
    dayOfWeek: null,
    time: null,
    ...overrides[process],
  })),
  dryStockMinShelfDays,
})

const withWindow = (form, process, patch) => ({
  ...form,
  windows: { ...form.windows, [process]: { ...form.windows[process], ...patch } },
})

test("dựng form từ GET: ô trống là chuỗi rỗng, chỉ thực đơn giữ thứ", () => {
  const form = toForm(
    response(
      {
        MENU_SUBMISSION: { dayOfWeek: 5, time: "16:00" },
        SUPPLY_REQUEST_BATCH_1: { dayOfWeek: 3, time: "06:30" },
        MEAL_ATTENDANCE: { time: "10:45" },
      },
      30,
    ),
  )
  assert.deepEqual(form.windows.MENU_SUBMISSION, { dayOfWeek: "5", time: "16:00" })
  assert.deepEqual(form.windows.SUPPLY_REQUEST_BATCH_1, { dayOfWeek: "", time: "06:30" })
  assert.deepEqual(form.windows.MEAL_ATTENDANCE, { dayOfWeek: "", time: "10:45" })
  assert.deepEqual(form.windows.DELIVERY_RECEIPT_BATCH_2, { dayOfWeek: "", time: "" })
  assert.equal(form.dryStockMinShelfDays, "30")

  const empty = toForm(null)
  assert.deepEqual(Object.keys(empty.windows), SCHOOL_PROCESSES)
  assert.equal(empty.dryStockMinShelfDays, "")
})

test("nhãn ưu tiên label từ API, thiếu thì dùng nhãn mặc định", () => {
  const labels = labelsFrom({
    windows: [{ process: "MEAL_ATTENDANCE", label: "Chốt điểm danh" }, { process: "LUNCH", label: "Cũ" }],
  })
  assert.equal(labels.MEAL_ATTENDANCE, "Chốt điểm danh")
  assert.equal(labels.SUPPLY_REQUEST_BATCH_1, "Tạo yêu cầu nhập hàng đợt 1")
  assert.equal(labels.LUNCH, undefined)
})

test("payload đúng 6 quy trình, chỉ thực đơn gửi dayOfWeek, ô trống gửi null", () => {
  let form = toForm(null)
  form = withWindow(form, "MENU_SUBMISSION", { dayOfWeek: "6", time: "20:00" })
  form = withWindow(form, "DELIVERY_RECEIPT_BATCH_2", { time: "09:15" })
  form = withWindow(form, "LUNCH", { time: "11:00" })
  form = withWindow(form, "AFTERNOON_MEAL", { time: "14:30" })
  form = { ...form, dryStockMinShelfDays: " 14 " }
  const payload = buildPayload(form)

  assert.deepEqual(
    payload.windows.map(item => item.process),
    [
      "MENU_SUBMISSION",
      "SUPPLY_REQUEST_BATCH_1",
      "DELIVERY_RECEIPT_BATCH_1",
      "MEAL_ATTENDANCE",
      "SUPPLY_REQUEST_BATCH_2",
      "DELIVERY_RECEIPT_BATCH_2",
    ],
  )
  assert.deepEqual(payload.windows[0], { process: "MENU_SUBMISSION", dayOfWeek: 6, time: "20:00" })
  assert.deepEqual(payload.windows[5], { process: "DELIVERY_RECEIPT_BATCH_2", time: "09:15" })
  assert.deepEqual(payload.windows[1], { process: "SUPPLY_REQUEST_BATCH_1", time: null })
  for (const item of payload.windows.slice(1)) assert.equal("dayOfWeek" in item, false)
  assert.equal(payload.dryStockMinShelfDays, 14)

  const cleared = buildPayload(toForm(null))
  assert.deepEqual(cleared.windows[0], { process: "MENU_SUBMISSION", dayOfWeek: null, time: null })
  assert.equal(cleared.dryStockMinShelfDays, null)
})

test("thực đơn cần cả thứ và giờ hoặc trống cả hai", () => {
  const base = toForm(null)
  assert.deepEqual(validateForm(base), {})
  assert.deepEqual(validateForm(withWindow(base, "MENU_SUBMISSION", { dayOfWeek: "2" })), {
    [fieldKey("MENU_SUBMISSION", "time")]: MESSAGES.menuNeedsTime,
  })
  assert.deepEqual(validateForm(withWindow(base, "MENU_SUBMISSION", { time: "08:00" })), {
    [fieldKey("MENU_SUBMISSION", "dayOfWeek")]: MESSAGES.menuNeedsDay,
  })
  assert.deepEqual(validateForm(withWindow(base, "MENU_SUBMISSION", { dayOfWeek: "9", time: "08:00" })), {
    [fieldKey("MENU_SUBMISSION", "dayOfWeek")]: MESSAGES.menuDay,
  })
  assert.deepEqual(validateForm(withWindow(base, "MENU_SUBMISSION", { dayOfWeek: "2", time: "08:00" })), {})
})

test("thực đơn không được đặt đúng 23:59 Chủ nhật", () => {
  const base = toForm(null)
  assert.deepEqual(validateForm(withWindow(base, "MENU_SUBMISSION", { dayOfWeek: "7", time: "23:59" })), {
    [fieldKey("MENU_SUBMISSION", "time")]: MESSAGES.menuLock,
  })
  for (const [dayOfWeek, time] of [["7", "23:58"], ["6", "23:59"]]) {
    assert.deepEqual(validateForm(withWindow(base, "MENU_SUBMISSION", { dayOfWeek, time })), {}, `${dayOfWeek} ${time}`)
  }
})

test("giờ phải dạng HH:mm", () => {
  const base = toForm(null)
  const key = fieldKey("MEAL_ATTENDANCE", "time")
  for (const time of ["7:30", "24:00", "07:60", "07:30:00"]) {
    assert.deepEqual(validateForm(withWindow(base, "MEAL_ATTENDANCE", { time })), { [key]: MESSAGES.time }, time)
  }
  assert.deepEqual(validateForm(withWindow(base, "MEAL_ATTENDANCE", { time: "07:30" })), {})
})

test("số ngày hạn dùng: trống hoặc số nguyên 1–365", () => {
  const base = toForm(null)
  for (const value of ["", " ", "1", "7", "365"]) {
    assert.deepEqual(validateForm({ ...base, dryStockMinShelfDays: value }), {}, value)
  }
  for (const value of ["0", "366", "-1", "1.5", "7,5", "abc", "1e2"]) {
    assert.deepEqual(
      validateForm({ ...base, dryStockMinShelfDays: value }),
      { dryStockMinShelfDays: MESSAGES.shelfDays },
      value,
    )
  }
})

test("trạng thái thay đổi và badge theo khối", () => {
  const saved = toForm(response({ DELIVERY_RECEIPT_BATCH_1: { time: "10:45" } }))
  assert.equal(isFormChanged(saved, saved), false)
  assert.equal(hasAnyConfigured(saved), true)
  assert.equal(hasAnyConfigured(toForm(null)), false)
  assert.equal(hasAnyConfigured({ ...toForm(null), dryStockMinShelfDays: "10" }), true)

  assert.equal(sectionStatus(["DELIVERY_RECEIPT_BATCH_1", "DELIVERY_RECEIPT_BATCH_2"], saved, saved), "saved")
  assert.equal(sectionStatus(["MEAL_ATTENDANCE"], saved, saved), "empty")
  const edited = withWindow(saved, "MEAL_ATTENDANCE", { time: "07:45" })
  assert.equal(isFormChanged(edited, saved), true)
  assert.equal(sectionStatus(["MEAL_ATTENDANCE"], edited, saved), "changed")
  assert.equal(sectionStatus(["DELIVERY_RECEIPT_BATCH_1", "DELIVERY_RECEIPT_BATCH_2"], edited, saved), "saved")

  assert.equal(shelfDaysStatus(saved, saved), "empty")
  assert.equal(shelfDaysStatus({ ...saved, dryStockMinShelfDays: "10" }, saved), "changed")
  const savedShelf = { ...saved, dryStockMinShelfDays: "10" }
  assert.equal(shelfDaysStatus(savedShelf, savedShelf), "saved")
})

test("lỗi 400 của backend được gắn về đúng ô theo vị trí quy trình", () => {
  const fields = serverFieldErrors([
    { field: "windows.5.time", message: "Giờ nhận hàng không hợp lệ" },
    { field: "windows.0.dayOfWeek", message: "Mốc tạo thực đơn cần chọn cả thứ và giờ, hoặc để trống cả hai" },
    { field: "dryStockMinShelfDays", message: "Hạn dùng tối thiểu phải là số nguyên từ 1 đến 365 ngày" },
    { field: "windows.99.time", message: "Bỏ qua" },
    { field: "body", message: "Bỏ qua" },
  ])
  assert.deepEqual(fields, {
    [fieldKey("DELIVERY_RECEIPT_BATCH_2", "time")]: "Giờ nhận hàng không hợp lệ",
    [fieldKey("MENU_SUBMISSION", "dayOfWeek")]: "Mốc tạo thực đơn cần chọn cả thứ và giờ, hoặc để trống cả hai",
    dryStockMinShelfDays: "Hạn dùng tối thiểu phải là số nguyên từ 1 đến 365 ngày",
  })
  assert.deepEqual(serverFieldErrors(undefined), {})
})

test("thông báo lỗi lưu ưu tiên lỗi cụ thể đầu tiên, rồi message của backend", () => {
  const validation = {
    response: {
      status: 400,
      data: {
        success: false,
        message: "Thông tin chưa đúng. Kiểm tra lại.",
        error: { fields: [{ field: "windows.5.time", message: "Giờ nhận hàng không hợp lệ" }] },
      },
    },
  }
  assert.deepEqual(parseSaveError(validation, "Lỗi"), {
    message: "Giờ nhận hàng không hợp lệ",
    fields: { [fieldKey("DELIVERY_RECEIPT_BATCH_2", "time")]: "Giờ nhận hàng không hợp lệ" },
  })

  const forbidden = { response: { status: 403, data: { message: "Chỉ Ban Giám hiệu được cấu hình mốc thời gian quy trình" } } }
  assert.deepEqual(parseSaveError(forbidden, "Lỗi"), {
    message: "Chỉ Ban Giám hiệu được cấu hình mốc thời gian quy trình",
    fields: {},
  })
  assert.equal(parseSaveError({ message: "Không thể kết nối máy chủ." }, "Lỗi").message, "Không thể kết nối máy chủ.")
  assert.equal(parseSaveError(null, "Lỗi").message, "Lỗi")
})

test("lỗi BE cùng windows.2.time đều hiện tại ô nhận hàng đợt 1", () => {
  const messages = [
    'Bữa "Bữa sáng" có giờ bắt đầu chế biến 07:30 sớm hơn giờ nhận hàng đợt 1 (08:00).',
    'Bữa "Bữa phụ" có giờ bắt đầu chế biến 07:45 sớm hơn giờ nhận hàng đợt 1 (08:00).',
  ]
  const items = messages.map(message => ({ field: "windows.2.time", message }))
  const fields = { [fieldKey("DELIVERY_RECEIPT_BATCH_1", "time")]: messages.join("\n") }
  assert.deepEqual(serverFieldErrors(items), fields)
  assert.deepEqual(parseSaveError({ response: { status: 400, data: { errors: items } } }, "Lỗi"), {
    message: messages[0],
    fields,
  })
})

test("D3 trên trang mốc: DR2 = 12:00 thỏa khi có bất kỳ bữa đang hoạt động >= 12:00, lỗi khi chỉ có bữa ẩn", () => {
  let form = toForm(null)
  form = withWindow(form, "SUPPLY_REQUEST_BATCH_1", { time: "05:30" })
  form = withWindow(form, "DELIVERY_RECEIPT_BATCH_1", { time: "07:00" })
  form = withWindow(form, "SUPPLY_REQUEST_BATCH_2", { time: "09:00" })
  form = withWindow(form, "DELIVERY_RECEIPT_BATCH_2", { time: "12:00" })
  const activeMeals = [
    { id: "lunch", name: "Bữa trưa", isActive: true, servingStart: "10:30" },
    { id: "dinner", name: "Bữa tối", isActive: true, servingStart: "16:30" },
  ]
  assert.deepEqual(validateForm(form, activeMeals), {})

  const hiddenOnlyMeals = [
    { id: "lunch", name: "Bữa trưa", isActive: true, servingStart: "10:30" },
    { id: "dinner", name: "Bữa tối", isActive: false, servingStart: "16:30" },
  ]
  assert.deepEqual(validateForm(form, hiddenOnlyMeals), {
    [fieldKey("DELIVERY_RECEIPT_BATCH_2", "time")]:
      "Cần ít nhất một bữa đang hoạt động có giờ bắt đầu chế biến từ 12:00 (giờ nhận hàng đợt 2) trở đi.",
  })
})

test("giờ điểm danh phải trước mốc tạo yêu cầu nhập hàng Đợt 2", () => {
  const base = toForm(null)
  const sr2 = withWindow(base, "SUPPLY_REQUEST_BATCH_2", { time: "08:00" })
  const key = fieldKey("MEAL_ATTENDANCE", "time")
  assert.deepEqual(validateForm(withWindow(sr2, "MEAL_ATTENDANCE", { time: "07:59" })), {})
  // Thiếu một trong hai mốc thì không kiểm tra
  assert.deepEqual(validateForm(withWindow(base, "MEAL_ATTENDANCE", { time: "23:00" })), {})
  assert.deepEqual(validateForm(sr2), {})
  for (const time of ["08:00", "08:01", "23:59"]) {
    assert.deepEqual(
      validateForm(withWindow(sr2, "MEAL_ATTENDANCE", { time })),
      { [key]: "Giờ điểm danh phải trước Tạo yêu cầu nhập hàng đợt 2 (08:00)." },
      time,
    )
  }
})
