import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { AxiosError } from "axios";
import { createServer } from "vite";
import viteConfig from "../vite.config.js";
import {
  MAX_MINUTES_BEFORE,
  MESSAGES,
  SCHOOL_REMINDER_ROLES,
  SUPPLIER_RECIPIENT_LABEL,
  apiErrorDetails,
  buildReminderPayload,
  createReminderRow,
  describeRecipients,
  formatMinutesBefore,
  hasFormErrors,
  mapFieldErrors,
  normalizeProcesses,
  reminderStatus,
  roleOptions,
  splitMinutes,
  toMinutes,
  toReminderForm,
  uniqueMessages,
  validateReminderForm,
} from "../src/pages/SYSTEM/ProcessReminders/component/processReminderConfig.js";

// Dữ liệu mẫu theo đúng dạng GET/PUT /process-reminders của backend.
const apiData = {
  processes: [
    {
      process: "SUPPLY_REQUEST_BATCH_1",
      label: "Tạo yêu cầu nhập hàng đợt 1",
      rolesConfigurable: true,
      reminders: [
        { minutesBefore: 30, isActive: true },
        { minutesBefore: 1440, isActive: false },
        { minutesBefore: 0, isActive: true },
      ],
      roleCodes: [],
      defaultRoleCodes: ["INGREDIENT_MANAGEMENT_DEPARTMENT"],
    },
    {
      process: "DELIVERY_RECEIPT_BATCH_1",
      label: "Nhận đơn hàng đợt 1",
      rolesConfigurable: false,
      reminders: [{ minutesBefore: 60, isActive: true }],
      roleCodes: [],
      defaultRoleCodes: [
        "INGREDIENT_SUPPLIER_ADMIN",
        "INGREDIENT_SUPPLIER_STAFF",
      ],
    },
    {
      process: "MEAL",
      label: "Bữa ăn",
      rolesConfigurable: true,
      reminders: [],
      roleCodes: ["SCHOOL_KITCHEN_STAFF", "SCHOOL_MANAGEMENT_BOARD"],
      defaultRoleCodes: ["SCHOOL_KITCHEN_STAFF"],
    },
  ],
};

const row = (amount, unit = "MINUTE", isActive = true) => ({
  ...createReminderRow(),
  amount,
  unit,
  isActive,
});
const form = (reminders, extra = {}) => ({
  process: "MEAL_ATTENDANCE",
  label: "Điểm danh",
  rolesConfigurable: true,
  defaultRoleCodes: ["HOMEROOM_TEACHER"],
  roleCodes: [],
  reminders,
  ...extra,
});

test("định dạng thời gian nhắc thân thiện", () => {
  assert.equal(formatMinutesBefore(30), "30 phút trước");
  assert.equal(formatMinutesBefore(120), "2 giờ trước");
  assert.equal(formatMinutesBefore(1440), "1 ngày trước");
  assert.equal(formatMinutesBefore(90), "1 giờ 30 phút trước");
  assert.equal(formatMinutesBefore(1501), "1 ngày 1 giờ 1 phút trước");
  assert.equal(formatMinutesBefore(MAX_MINUTES_BEFORE), "7 ngày trước");
  for (const value of [0, -5, 1.5, "30", null, undefined])
    assert.equal(formatMinutesBefore(value), "", String(value));
});

test("quy đổi số + đơn vị ra phút và tách ngược để sửa", () => {
  assert.equal(toMinutes("45", "MINUTE"), 45);
  assert.equal(toMinutes(" 2 ", "HOUR"), 120);
  assert.equal(toMinutes("3", "DAY"), 4320);
  for (const [amount, unit] of [
    ["1.5", "HOUR"],
    ["1,5", "HOUR"],
    ["-1", "MINUTE"],
    ["abc", "MINUTE"],
    ["", "MINUTE"],
    ["2", "WEEK"],
    ["1e3", "MINUTE"],
  ])
    assert.equal(toMinutes(amount, unit), null, `${amount} ${unit}`);

  assert.deepEqual(splitMinutes(30), { amount: "30", unit: "MINUTE" });
  assert.deepEqual(splitMinutes(90), { amount: "90", unit: "MINUTE" });
  assert.deepEqual(splitMinutes(120), { amount: "2", unit: "HOUR" });
  assert.deepEqual(splitMinutes(2880), { amount: "2", unit: "DAY" });
  for (let minutes = 1; minutes <= MAX_MINUTES_BEFORE; minutes += 7) {
    const { amount, unit } = splitMinutes(minutes);
    assert.equal(toMinutes(amount, unit), minutes);
  }
});

test("validate trùng quy tắc backend: 1–10080 phút, số nguyên, không trùng", () => {
  const valid = form([
    row("1"),
    row("7", "DAY"),
    row("2", "HOUR", false),
    row("90"),
  ]);
  assert.equal(hasFormErrors(validateReminderForm(valid)), false);
  assert.equal(hasFormErrors(validateReminderForm(form([]))), false);

  const errors = validateReminderForm(
    form([
      row(""),
      row("1.5", "HOUR"),
      row("0"),
      row("8", "DAY"),
      row("10081"),
    ]),
  );
  assert.deepEqual(errors.reminders, [
    MESSAGES.amountRequired,
    MESSAGES.amountInteger,
    MESSAGES.amountRange,
    MESSAGES.amountRange,
    MESSAGES.amountRange,
  ]);
  assert.equal(validateReminderForm(form([row("168", "HOUR")])).reminders[0], "");

  // 60 phút và 1 giờ là cùng một mốc nhắc.
  const duplicate = validateReminderForm(
    form([row("60"), row("1", "HOUR"), row("30")]),
  );
  assert.deepEqual(duplicate.reminders, ["", MESSAGES.duplicate, ""]);
});

test("tối đa 5 lần nhắc và vai trò phải đúng định dạng", () => {
  const six = form(["1", "2", "3", "4", "5", "6"].map((amount) => row(amount)));
  assert.equal(validateReminderForm(six).list, MESSAGES.tooMany);
  assert.equal(validateReminderForm(form(six.reminders.slice(0, 5))).list, "");

  assert.equal(
    validateReminderForm(form([], { roleCodes: ["bad code"] })).roleCodes,
    MESSAGES.invalidRole,
  );
  // Quy trình nhận hàng không gửi vai trò nên không kiểm tra.
  assert.equal(
    validateReminderForm(
      form([], { rolesConfigurable: false, roleCodes: ["bad code"] }),
    ).roleCodes,
    "",
  );
});

test("dựng payload PUT: phút nguyên, giữ thứ tự dòng, bỏ vai trò trùng, nhận hàng gửi roleCodes rỗng", () => {
  assert.deepEqual(
    buildReminderPayload(
      form([row("2", "HOUR"), row("15", "MINUTE", false)], {
        roleCodes: ["HOMEROOM_TEACHER", "HOMEROOM_TEACHER", "PARENTS_COMMITTEE"],
      }),
    ),
    {
      process: "MEAL_ATTENDANCE",
      reminders: [
        { minutesBefore: 120, isActive: true },
        { minutesBefore: 15, isActive: false },
      ],
      roleCodes: ["HOMEROOM_TEACHER", "PARENTS_COMMITTEE"],
    },
  );
  assert.deepEqual(
    buildReminderPayload(
      form([], {
        process: "DELIVERY_RECEIPT_BATCH_2",
        rolesConfigurable: false,
        roleCodes: ["SCHOOL_KITCHEN_STAFF"],
      }),
    ),
    { process: "DELIVERY_RECEIPT_BATCH_2", reminders: [], roleCodes: [] },
  );
  assert.deepEqual(
    Object.keys(buildReminderPayload(form([]))).sort(),
    ["process", "reminders", "roleCodes"],
  );
});

test("chuẩn hoá dữ liệu API, người nhận và trạng thái gửi", () => {
  const [supply, receipt, meal] = normalizeProcesses(apiData);
  assert.equal(meal.process, "MEAL");
  assert.equal(meal.label, "Bữa ăn");
  assert.deepEqual(supply.reminders, [
    { minutesBefore: 1440, isActive: false },
    { minutesBefore: 30, isActive: true },
  ]);
  assert.deepEqual(describeRecipients(supply), {
    type: "SCHOOL",
    labels: ["Bộ phận Quản lý Kho & Nguyên liệu"],
    isDefault: true,
  });
  assert.deepEqual(describeRecipients(receipt), {
    type: "SUPPLIER",
    labels: [SUPPLIER_RECIPIENT_LABEL],
    isDefault: false,
  });
  assert.deepEqual(describeRecipients(meal), {
    type: "SCHOOL",
    labels: ["Nhân viên Bếp / Bếp trưởng", "Ban Giám Hiệu"],
    isDefault: false,
  });
  assert.equal(reminderStatus(supply), "ON");
  assert.equal(reminderStatus(meal), "NONE");
  assert.equal(
    reminderStatus({ reminders: [{ minutesBefore: 5, isActive: false }] }),
    "ALL_OFF",
  );
  assert.deepEqual(normalizeProcesses(null), []);
  assert.deepEqual(normalizeProcesses({ processes: "x" }), []);
});

test("mở form sửa từ cấu hình hiện có", () => {
  const [supply, receipt] = normalizeProcesses(apiData);
  const supplyForm = toReminderForm(supply);
  assert.deepEqual(
    supplyForm.reminders.map(({ amount, unit, isActive }) => ({
      amount,
      unit,
      isActive,
    })),
    [
      { amount: "1", unit: "DAY", isActive: false },
      { amount: "30", unit: "MINUTE", isActive: true },
    ],
  );
  assert.equal(new Set(supplyForm.reminders.map((item) => item.key)).size, 2);
  assert.deepEqual(buildReminderPayload(supplyForm).reminders, [
    { minutesBefore: 1440, isActive: false },
    { minutesBefore: 30, isActive: true },
  ]);
  assert.deepEqual(toReminderForm(receipt).roleCodes, []);
  assert.equal(toReminderForm(receipt).rolesConfigurable, false);
});

test("danh sách vai trò chọn được là đủ 7 vai trò nhà trường", () => {
  assert.deepEqual([...SCHOOL_REMINDER_ROLES].sort(), [
    "HOMEROOM_TEACHER",
    "INGREDIENT_MANAGEMENT_DEPARTMENT",
    "PARENTS_COMMITTEE",
    "SCHOOL_ADMINISTRATION",
    "SCHOOL_KITCHEN_STAFF",
    "SCHOOL_MANAGEMENT_BOARD",
    "SCHOOL_NUTRITION_OFFICER",
  ]);
  assert.deepEqual(roleOptions(["SCHOOL_KITCHEN_STAFF", "NEW_SCHOOL_ROLE"]), [
    ...SCHOOL_REMINDER_ROLES,
    "NEW_SCHOOL_ROLE",
  ]);
});

test("đọc lỗi backend và gắn vào đúng dòng", () => {
  const error = {
    message: "Thông tin chưa đúng. Kiểm tra lại.",
    response: {
      status: 400,
      data: {
        success: false,
        statusCode: 400,
        message: "Thông tin chưa đúng. Kiểm tra lại.",
        error: {
          fields: [
            { field: "reminders.1.minutesBefore", message: "Số phút trước mốc bị trùng" },
            { field: "roleCodes.0", message: "Vai trò không thuộc nhóm nhà trường" },
            { field: "roleCodes.1", message: "Vai trò không thuộc nhóm nhà trường" },
            { field: "reminders", message: "Mỗi quy trình có tối đa 5 cảnh báo" },
          ],
        },
      },
    },
  };
  const details = apiErrorDetails(error, "fallback");
  assert.equal(details.message, "Thông tin chưa đúng. Kiểm tra lại.");
  assert.equal(details.fields.length, 4);
  assert.deepEqual(mapFieldErrors(details.fields, 2), {
    reminders: ["", "Số phút trước mốc bị trùng"],
    list: "Mỗi quy trình có tối đa 5 cảnh báo",
    roleCodes: "Vai trò không thuộc nhóm nhà trường",
  });
  assert.equal(
    uniqueMessages(details.fields),
    "Số phút trước mốc bị trùng; Vai trò không thuộc nhóm nhà trường; Mỗi quy trình có tối đa 5 cảnh báo",
  );
  assert.deepEqual(apiErrorDetails({}, "Không lưu được"), {
    message: "Không lưu được",
    fields: [],
  });
  assert.deepEqual(
    apiErrorDetails({ response: { data: { message: "Lỗi", errors: [{ path: "roleCodes", message: "Sai" }] } } }, "x").fields,
    [{ field: "roleCodes", message: "Sai" }],
  );
});

// ---------------------------------------------------------------------------
// ProcessReminderService qua axios wrapper thật (adapter giả).
// ---------------------------------------------------------------------------
let server;
let http;
let ProcessReminderService;
let requests = [];
let respond = () => ({ success: true, statusCode: 200, data: apiData });
const savedWindow = globalThis.window;

before(async () => {
  server = await createServer({
    ...viteConfig,
    configFile: false,
    plugins: [],
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, entries: [] },
    appType: "custom",
  });
  globalThis.window = {
    location: { replace: () => assert.fail("Unexpected navigation redirect") },
  };
  http = (await server.ssrLoadModule("/src/services/01_axios/index.js")).default;
  ProcessReminderService = (
    await server.ssrLoadModule("/src/services/ProcessReminderService/index.js")
  ).default;
  http.defaults.adapter = async (config) => {
    requests.push(config);
    const payload = await respond(config);
    return { status: 200, statusText: "OK", headers: {}, config, data: payload };
  };
});

after(async () => {
  if (savedWindow === undefined) delete globalThis.window;
  else globalThis.window = savedWindow;
  await server?.close();
});

beforeEach(() => {
  requests = [];
  respond = () => ({ success: true, statusCode: 200, data: apiData });
});

test("service list() gọi GET /process-reminders và trả data của envelope", async () => {
  const controller = new AbortController();
  const data = await ProcessReminderService.list(controller.signal);
  assert.deepEqual(data, apiData);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, "get");
  assert.equal(requests[0].url, "/process-reminders");
  assert.equal(requests[0].notifyOnError, false);
  assert.equal(requests[0].signal, controller.signal);
});

test("service update() gửi PUT body nguyên vẹn, kèm CSRF và trả danh sách mới", async () => {
  const body = {
    process: "MEAL",
    reminders: [{ minutesBefore: 30, isActive: true }],
    roleCodes: ["SCHOOL_KITCHEN_STAFF"],
  };
  const data = await ProcessReminderService.update(body);
  assert.deepEqual(data, apiData);
  assert.equal(requests[0].method, "put");
  assert.equal(requests[0].url, "/process-reminders");
  assert.deepEqual(JSON.parse(requests[0].data), body);
  assert.equal(requests[0].headers.get("X-CSRF-Protection"), "1");
  assert.equal(requests[0].notifyOnError, false);
});

test("service update() để lỗi 400 của backend đi tiếp cho trang tự hiện notice", async () => {
  respond = (config) => {
    throw new AxiosError("Bad Request", "ERR_BAD_REQUEST", config, null, {
      status: 400,
      statusText: "Bad Request",
      headers: {},
      config,
      data: {
        success: false,
        statusCode: 400,
        message: "Thông tin chưa đúng. Kiểm tra lại.",
        error: {
          fields: [
            { field: "roleCodes", message: "Người nhận cảnh báo nhận hàng là nhà cung cấp, không chọn vai trò" },
          ],
        },
      },
    });
  };
  await assert.rejects(
    ProcessReminderService.update({
      process: "DELIVERY_RECEIPT_BATCH_1",
      reminders: [],
      roleCodes: ["SCHOOL_KITCHEN_STAFF"],
    }),
    (error) => {
      const details = apiErrorDetails(error, "fallback");
      assert.equal(error.response.status, 400);
      assert.equal(details.message, "Thông tin chưa đúng. Kiểm tra lại.");
      assert.equal(mapFieldErrors(details.fields, 0).roleCodes, details.fields[0].message);
      return true;
    },
  );
});
