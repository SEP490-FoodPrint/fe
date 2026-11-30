// Logic thuần của trang cấu hình nhắc theo quy trình; giới hạn trùng backend
// (be/src/modules/school-time-window/school-process.ts và school-time-window.validation.ts).
import { ROLES, ROLE_LABELS } from "../../../../constants/roles.js";

export const MAX_REMINDERS = 5;
export const MIN_MINUTES_BEFORE = 1;
export const MAX_MINUTES_BEFORE = 10080; // 7 ngày

export const TIME_UNITS = [
  { value: "MINUTE", label: "phút", minutes: 1 },
  { value: "HOUR", label: "giờ", minutes: 60 },
  { value: "DAY", label: "ngày", minutes: 1440 },
];

// Các vai trò thuộc tổ chức SCHOOL (backend chỉ nhận vai trò có type = SCHOOL).
export const SCHOOL_REMINDER_ROLES = [
  ROLES.SCHOOL_MANAGEMENT_BOARD,
  ROLES.SCHOOL_NUTRITION_OFFICER,
  ROLES.INGREDIENT_MANAGEMENT,
  ROLES.SCHOOL_KITCHEN_STAFF,
  ROLES.HOMEROOM_TEACHER,
  ROLES.PARENTS_COMMITTEE,
  ROLES.SCHOOL_ADMINISTRATION,
];

export const SUPPLIER_RECIPIENT_LABEL = "Nhà cung cấp (cố định)";

export const MESSAGES = {
  amountRequired: "Nhập thời gian nhắc",
  amountInteger: "Nhập số nguyên, ví dụ 30",
  amountRange: "Chỉ nhắc trước từ 1 phút đến 7 ngày",
  duplicate: "Trùng thời gian với lần nhắc khác",
  tooMany: `Mỗi quy trình có tối đa ${MAX_REMINDERS} lần nhắc`,
  invalidRole: "Vai trò không hợp lệ",
};

const ROLE_CODE_REGEX = /^[A-Z][A-Z0-9_]{0,59}$/;
const DURATION_PARTS = [
  [1440, "ngày"],
  [60, "giờ"],
  [1, "phút"],
];

export const roleLabel = (code) => ROLE_LABELS[code] || code;

const isMinutes = (value) => Number.isInteger(value) && value > 0;

/** 90 → "1 giờ 30 phút"; 1440 → "1 ngày". */
export function formatDuration(minutes) {
  if (!isMinutes(minutes)) return "";
  let rest = minutes;
  const parts = [];
  for (const [size, label] of DURATION_PARTS) {
    const count = Math.floor(rest / size);
    if (count) {
      parts.push(`${count} ${label}`);
      rest -= count * size;
    }
  }
  return parts.join(" ");
}

/** 30 → "30 phút trước"; 120 → "2 giờ trước"; 1440 → "1 ngày trước". */
export const formatMinutesBefore = (minutes) =>
  isMinutes(minutes) ? `${formatDuration(minutes)} trước` : "";

/** Đơn vị lớn nhất chia hết để hiện trong ô nhập: 120 → 2 giờ, 90 → 90 phút. */
export function splitMinutes(minutes) {
  const unit =
    [...TIME_UNITS].reverse().find((item) => minutes % item.minutes === 0) ||
    TIME_UNITS[0];
  return { amount: String(minutes / unit.minutes), unit: unit.value };
}

/** Quy đổi số + đơn vị ra phút; `null` khi không phải số nguyên không âm. */
export function toMinutes(amount, unit) {
  const text = String(amount ?? "").trim();
  const factor = TIME_UNITS.find((item) => item.value === unit)?.minutes;
  if (!factor || !/^\d{1,6}$/.test(text)) return null;
  return Number(text) * factor;
}

/** Lần nhắc xếp theo thời gian diễn ra: nhắc sớm nhất (nhiều phút nhất) trước. */
export const sortReminders = (reminders = []) =>
  [...reminders].sort((a, b) => b.minutesBefore - a.minutesBefore);

const stringList = (value) =>
  Array.isArray(value)
    ? value.filter((item) => typeof item === "string" && item)
    : [];

/** Chuẩn hoá dữ liệu `{ processes }` từ GET/PUT `/process-reminders`. */
export function normalizeProcesses(data) {
  if (!Array.isArray(data?.processes)) return [];
  return data.processes
    .filter((item) => item && typeof item.process === "string")
    .map((item) => ({
      process: item.process,
      label: item.label || item.process,
      rolesConfigurable: item.rolesConfigurable === true,
      reminders: sortReminders(
        (Array.isArray(item.reminders) ? item.reminders : [])
          .filter((reminder) => isMinutes(reminder?.minutesBefore))
          .map((reminder) => ({
            minutesBefore: reminder.minutesBefore,
            isActive: reminder.isActive === true,
          })),
      ),
      roleCodes: stringList(item.roleCodes),
      defaultRoleCodes: stringList(item.defaultRoleCodes),
    }));
}

/** NONE: chưa có lần nhắc; ALL_OFF: có nhưng đều tắt; ON: có ít nhất một lần bật. */
export function reminderStatus(config) {
  const reminders = config?.reminders || [];
  if (!reminders.length) return "NONE";
  return reminders.some((item) => item.isActive) ? "ON" : "ALL_OFF";
}

/** Người nhận hiển thị trong danh sách. */
export function describeRecipients(config) {
  if (!config?.rolesConfigurable)
    return { type: "SUPPLIER", labels: [SUPPLIER_RECIPIENT_LABEL], isDefault: false };
  const custom = config.roleCodes.length > 0;
  return {
    type: "SCHOOL",
    labels: (custom ? config.roleCodes : config.defaultRoleCodes).map(roleLabel),
    isDefault: !custom,
  };
}

/** Vai trò cho phép chọn: danh sách SCHOOL tĩnh, thêm mã đang lưu mà FE chưa biết. */
export const roleOptions = (roleCodes = []) => [
  ...SCHOOL_REMINDER_ROLES,
  ...roleCodes.filter((code) => !SCHOOL_REMINDER_ROLES.includes(code)),
];

let rowSeq = 0;
const nextRowKey = () => `reminder-${++rowSeq}`;

export const createReminderRow = () => ({
  key: nextRowKey(),
  amount: "",
  unit: "MINUTE",
  isActive: true,
});

/** Dữ liệu một quy trình → trạng thái form trong hộp thoại sửa. */
export function toReminderForm(config) {
  return {
    process: config.process,
    label: config.label,
    rolesConfigurable: config.rolesConfigurable,
    defaultRoleCodes: [...config.defaultRoleCodes],
    reminders: sortReminders(config.reminders).map((reminder) => ({
      key: nextRowKey(),
      ...splitMinutes(reminder.minutesBefore),
      isActive: reminder.isActive,
    })),
    roleCodes: config.rolesConfigurable ? [...config.roleCodes] : [],
  };
}

export const emptyFormErrors = (rowCount = 0) => ({
  reminders: Array(rowCount).fill(""),
  list: "",
  roleCodes: "",
});

export const hasFormErrors = (errors) =>
  Boolean(errors.list || errors.roleCodes || errors.reminders.some(Boolean));

function amountError(row) {
  const text = String(row.amount ?? "").trim();
  if (!text) return MESSAGES.amountRequired;
  const minutes = toMinutes(text, row.unit);
  if (minutes === null) return MESSAGES.amountInteger;
  if (minutes < MIN_MINUTES_BEFORE || minutes > MAX_MINUTES_BEFORE)
    return MESSAGES.amountRange;
  return "";
}

/** Kiểm tra như backend: tối đa 5 lần, 1–10080 phút, không trùng; vai trò đúng định dạng, không chọn với nhận hàng. */
export function validateReminderForm(form) {
  const errors = emptyFormErrors(form.reminders.length);
  if (form.reminders.length > MAX_REMINDERS) errors.list = MESSAGES.tooMany;
  const seen = new Set();
  form.reminders.forEach((row, index) => {
    const message = amountError(row);
    if (message) {
      errors.reminders[index] = message;
      return;
    }
    const minutes = toMinutes(row.amount, row.unit);
    if (seen.has(minutes)) errors.reminders[index] = MESSAGES.duplicate;
    seen.add(minutes);
  });
  if (
    form.rolesConfigurable &&
    (form.roleCodes.length > 20 ||
      form.roleCodes.some((code) => !ROLE_CODE_REGEX.test(code)))
  )
    errors.roleCodes = MESSAGES.invalidRole;
  return errors;
}

/** Body PUT `/process-reminders`; giữ thứ tự dòng để lỗi `reminders.<i>` của backend trỏ đúng dòng. */
export function buildReminderPayload(form) {
  return {
    process: form.process,
    reminders: form.reminders.map((row) => ({
      minutesBefore: toMinutes(row.amount, row.unit),
      isActive: Boolean(row.isActive),
    })),
    roleCodes: form.rolesConfigurable ? [...new Set(form.roleCodes)] : [],
  };
}

/** Lỗi API: `message` và danh sách `{ field, message }` (backend trả trong `error.fields`). */
export function apiErrorDetails(error, fallback) {
  const data = error?.response?.data;
  const raw = Array.isArray(data?.error?.fields)
    ? data.error.fields
    : Array.isArray(data?.errors)
      ? data.errors
      : [];
  return {
    message: data?.message || error?.message || fallback,
    fields: raw
      .filter((item) => item && typeof item.message === "string")
      .map((item) => ({
        field: String(item.field ?? item.path ?? ""),
        message: item.message,
      })),
  };
}

/** Gắn lỗi theo trường của backend vào form (`reminders.2.minutesBefore`, `roleCodes.0`, ...). */
export function mapFieldErrors(fields, rowCount) {
  const errors = emptyFormErrors(rowCount);
  fields.forEach(({ field, message }) => {
    const [root, index] = field.split(".");
    if (root === "reminders") {
      const row = Number(index);
      if (Number.isInteger(row) && row >= 0 && row < rowCount)
        errors.reminders[row] ||= message;
      else errors.list ||= message;
    } else if (root === "roleCodes") errors.roleCodes ||= message;
  });
  return errors;
}

export const uniqueMessages = (fields) =>
  [...new Set(fields.map((item) => item.message))].join("; ");
