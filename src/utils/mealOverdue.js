const STEPS = {
  1: "NCC khai báo giao hàng",
  2: "Kiểm nhận nguyên liệu",
  3: "Nấu xong mẻ",
  4: "Lưu mẫu",
  5: "Xác nhận giao suất",
};

export function overdueForStep(list, step) {
  return Array.isArray(list) ? list.filter((meal) => meal.currentStep <= step) : [];
}

export function formatOverdueMeal({ name, servingEnd, currentStep, schoolName }) {
  const label = schoolName ? `${schoolName} · ${name}` : name;
  return `${label} đã quá giờ hoàn thành phân bổ (${servingEnd}). Đang chờ: ${STEPS[currentStep]}.`;
}
