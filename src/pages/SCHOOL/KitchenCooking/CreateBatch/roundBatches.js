import { batchServesMenu, isCookingStarted } from "src/services/KitchenService/adapter";

/**
 * TASK-10 v8 (V29, V32): lô do hệ thống tự lập theo đợt giao, bếp không lập lô thủ công.
 * Kanban chỉ đưa lô chính thức (CONFIRMED trở đi) vào "Đang nấu"; món chưa có lô chính thức
 * ở lại "Danh sách món" kèm lý do chờ.
 */

/** Lô đã lập theo đợt giao nhưng chưa chính thức (kho chưa duyệt hoặc chờ Đợt 2). */
export const ROUND_WAITING_STATUSES = new Set(["PENDING_APPROVAL", "ROUND1_APPROVED", "ROUND2_APPROVED"]);

const servesDish = (batch, dish) =>
  batch.mealType === dish.mealType &&
  // Mẻ nấu chung phục vụ nhiều thực đơn khối: so với mọi thực đơn của mẻ, không chỉ thực đơn chính.
  (!dish.menuDayId || batchServesMenu(batch, dish.menuDayId)) &&
  (batch.batchDishIds || [batch.dishId]).some((id) => id && (id === dish.dishId || id === dish.id));

function waitReason(waiting) {
  if (waiting.some((batch) => batch.status === "PENDING_APPROVAL")) return "Chờ kho duyệt lô";
  if (waiting.length) return "Chờ chốt sau Đợt 2";
  return "Chưa có lô, chờ nhập Đợt 1";
}

/**
 * Tách lô thành lô bếp thao tác được (Đang nấu / Đã nấu xong / Đã lưu mẫu) và món còn chờ.
 * Bỏ lô đã hủy.
 */
const WAIT_ORDER = ["Chưa có lô, chờ nhập Đợt 1", "Chờ kho duyệt lô", "Chờ chốt sau Đợt 2"];

/**
 * Bếp nấu theo món, không chia theo khối: món trùng (cùng món, cùng bữa) ở nhiều thực đơn khối
 * gộp thành một thẻ, cộng suất và lớp chưa chốt; lý do chờ lấy lý do chặn sớm nhất.
 */
export function mergePendingByDish(pending = []) {
  const groups = new Map();
  for (const dish of pending) {
    const key = `${dish.mealType}:${dish.dishId || dish.id}`;
    const prev = groups.get(key);
    if (!prev) {
      groups.set(key, { ...dish, id: `${dish.mealType}-${dish.dishId || dish.id}`, menuDayIds: [dish.menuDayId].filter(Boolean) });
      continue;
    }
    prev.portionStandard = Number(prev.portionStandard || 0) + Number(dish.portionStandard || 0);
    prev.unfinalizedClasses = [...(prev.unfinalizedClasses || []), ...(dish.unfinalizedClasses || [])];
    prev.waitingBatchCount = Number(prev.waitingBatchCount || 0) + Number(dish.waitingBatchCount || 0);
    if (dish.menuDayId) prev.menuDayIds.push(dish.menuDayId);
    // Mẻ nấu chung phục vụ nhiều khối: cùng một mẻ chỉ bấm "Nấu" một lần.
    if (dish.readyBatchIds?.length)
      prev.readyBatchIds = [...new Set([...(prev.readyBatchIds || []), ...dish.readyBatchIds])];
    const rank = (reason) => { const i = WAIT_ORDER.indexOf(reason); return i < 0 ? WAIT_ORDER.length : i; };
    if (rank(dish.waitReason) < rank(prev.waitReason)) prev.waitReason = dish.waitReason;
  }
  return [...groups.values()];
}

/** Mẻ chính thức nhưng bếp chưa bấm "Nấu": nằm ở Danh sách món, chưa sang Đang nấu. */
const readyToCook = (batch) =>
  !ROUND_WAITING_STATUSES.has(batch.status) && batch.status !== "COMPLETED" && !isCookingStarted(batch);

export function splitRoundBatches(formattedBatches, todayDishes) {
  const live = formattedBatches.filter((batch) => batch.status !== "CANCELLED");
  const batches = live.filter((batch) => !ROUND_WAITING_STATUSES.has(batch.status) && !readyToCook(batch));
  const pending = todayDishes
    .map((dish) => ({ dish, ready: live.filter((batch) => readyToCook(batch) && servesDish(batch, dish)) }))
    // Món còn mẻ sẵn sàng nấu vẫn ở Danh sách món, kể cả khi đã có mẻ khác đang nấu.
    .filter(({ dish, ready }) => ready.length || !batches.some((batch) => servesDish(batch, dish)))
    .map(({ dish, ready }) => {
      if (ready.length)
        return { ...dish, waitingBatchCount: 0, readyBatchIds: ready.map((batch) => batch.id), waitReason: undefined };
      const waiting = live.filter((batch) => ROUND_WAITING_STATUSES.has(batch.status) && servesDish(batch, dish));
      return { ...dish, waitingBatchCount: waiting.length, waitReason: waitReason(waiting) };
    });
  return { batches, pending };
}
