import http from "../01_axios";
import { apiProcessReminders } from "./urls";

// Cấu hình nhắc theo quy trình (System Admin). Cả hai API trả `{ processes }` đủ 8 quy trình.
const ProcessReminderService = {
  async list(signal) {
    return (
      await http.get(apiProcessReminders, { signal, notifyOnError: false })
    ).data;
  },
  // Lưu từng quy trình: `{ process, reminders: [{ minutesBefore, isActive }], roleCodes }`.
  async update(body) {
    return (
      await http.put(apiProcessReminders, body, { notifyOnError: false })
    ).data;
  },
};

export default ProcessReminderService;
