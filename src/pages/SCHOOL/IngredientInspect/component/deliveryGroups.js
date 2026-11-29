// Gom các xe giao (delivery) theo đợt của đơn: số đơn có đuôi "-D1", "-D1-2", "-D2"...
const ROUND_PATTERN = /-D(\d+)(?:-\d+)?$/i;

export function deliveryRound(requestNo) {
  const match = ROUND_PATTERN.exec(String(requestNo || ""));
  return match ? Number(match[1]) : null;
}

export const isReceived = (item) => item.status === "RECEIVED";
export const isInspecting = (item) => ["ARRIVED", "PENDING_APPROVAL"].includes(item.status);
export const isRejected = (item) => item.status === "REJECTED";

// Tiến độ ký duyệt của các bộ phận bắt buộc (PRIMARY + REQUIRED) cho một xe.
export function approvalProgress(item) {
  if (item?.approvalSummary) {
    return {
      approved: item.approvalSummary.requiredApproved ?? 0,
      total: item.approvalSummary.requiredTotal ?? 0,
      rejected: item.status === "REJECTED",
    };
  }
  const approvals = item?.deliveryApprovals || [];
  const required = Array.isArray(item?.requiredRoles)
    ? item.requiredRoles.filter((role) => role.tier !== "OPTIONAL")
    : null;
  return {
    approved: approvals.filter((approval) => approval.decision === "APPROVE").length,
    // Không đoán số bộ phận khi API không trả cấu hình duyệt.
    total: required ? required.length : null,
    rejected: approvals.some((approval) => approval.decision === "REJECT"),
  };
}

/** Nhãn tiến độ ký duyệt; thiếu dữ liệu cấu hình thì hiện "—". */
export function approvalProgressLabel(progress, suffix = "") {
  if (progress.rejected) return "Có bộ phận từ chối";
  if (progress.total === null) return "—";
  return `${progress.approved}/${progress.total}${suffix}`;
}

export function groupDeliveriesByRound(items = []) {
  const groups = new Map();
  for (const item of items) {
    // Đợt lấy từ batchNo của API; regex mã đơn chỉ là fallback cho API cũ chưa trả batchNo.
    const round =
      item.batchNo !== undefined
        ? (item.batchNo ?? null)
        : deliveryRound(item.requestNo);
    const isDry =
      item.orderType === "DRY_STOCK" ||
      item.isDryOnly ||
      (Array.isArray(item.requiredRoles) &&
        item.requiredRoles.length === 1 &&
        item.requiredRoles[0]?.code === "INGREDIENT_MANAGEMENT_DEPARTMENT");

    const key = round
      ? `round-${round}`
      : isDry
        ? "dry-stock"
        : item.requestNo
          ? "other"
          : "standalone";

    if (!groups.has(key)) {
      groups.set(key, {
        key,
        order: round ?? (key === "dry-stock" ? 800 : key === "other" ? 900 : 1000),
        label: round
          ? `Đợt ${round}`
          : key === "dry-stock"
            ? "Đồ lưu kho (Lương thực & Gia vị)"
            : key === "other"
              ? "Đơn khác"
              : "Giao không theo đơn",
        items: [],
      });
    }
    groups.get(key).items.push(item);
  }
  return [...groups.values()]
    .sort((a, b) => a.order - b.order)
    .map((group) => ({
      ...group,
      received: group.items.filter(isReceived).length,
      inspecting: group.items.filter(isInspecting).length,
      rejected: group.items.filter(isRejected).length,
    }));
}

export function groupSummary(group) {
  return [
    `${group.items.length} xe`,
    group.received ? `${group.received} đã nhận` : "",
    group.inspecting ? `${group.inspecting} đang kiểm` : "",
    group.rejected ? `${group.rejected} bị từ chối` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
