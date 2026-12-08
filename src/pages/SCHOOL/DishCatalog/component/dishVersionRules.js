import { NO_DATA_TEXT } from "../../../../constants/ui.js";

/** Kiểm tra món có đang sửa theo chế độ tạo phiên bản mới hay không. */
export const isNewVersionEdit = (dish) => dish?.editMode === "NEW_VERSION";

/** Thông báo hiển thị trên form sửa khi lưu sẽ tạo phiên bản món mới. */
export const newVersionNotice =
  "Món đã dùng trong thực đơn trước đây. Lưu sẽ tạo phiên bản mới; thực đơn đã duyệt giữ bản cũ, thực đơn nháp chuyển sang bản mới.";

/** Thông báo ngắn sau khi lưu món; trả null nếu chỉ cập nhật trực tiếp. */
export const saveResultMessage = (data) => {
  if (!data?.replacedDishId) return null;
  const updatedCount = Array.isArray(data.updatedMenuIds) ? data.updatedMenuIds.length : 0;
  return updatedCount > 0
    ? `Đã tạo phiên bản mới. Đã cập nhật ${updatedCount} thực đơn nháp.`
    : "Đã tạo phiên bản mới.";
};

/**
 * Món cần mở chi tiết sau khi lưu: chỉ khi vừa tạo phiên bản mới, lấy đúng dòng món mới
 * trong danh mục vừa tải lại; trả null nếu sửa trực tiếp hoặc danh mục chưa có món mới.
 */
export const replacementDishToOpen = (data, rows) => {
  if (!data?.replacedDishId || !data?.id || !Array.isArray(rows)) return null;
  return rows.find((row) => row?.id === data.id) ?? null;
};

const formatCreatedAt = (value) => {
  if (!value) return NO_DATA_TEXT;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return NO_DATA_TEXT;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const hour = byType.hour === "24" ? "00" : byType.hour;
  return `${byType.day}/${byType.month}/${byType.year} ${hour}:${byType.minute}`;
};

/** Chuẩn hóa danh sách phiên bản món để hiển thị lịch sử chỉnh sửa, giữ nguyên thứ tự từ API. */
export const versionRows = (items) => {
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    id: item?.id ?? "",
    name: item?.name || NO_DATA_TEXT,
    createdLabel: formatCreatedAt(item?.createdAt),
    isCurrent: Boolean(item?.isCurrent),
  }));
};
