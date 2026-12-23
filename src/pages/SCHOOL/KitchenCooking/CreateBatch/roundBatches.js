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

/**
 * Lý do chờ của món chưa có lô chính thức. Bữa đã có lô của món khác (Đợt 1 đã về và lập mẻ) mà món này chưa
 * có lô: món chỉ lập mẻ ở Đợt 2, vd. món riêng cho nhóm dị ứng (dị ứng tính theo điểm danh ở Đợt 2).
 */
function waitReason(waiting, mealHasBatches = false) {
  if (waiting.some((batch) => batch.status === "PENDING_APPROVAL")) return "Chờ kho duyệt lô";
  if (waiting.length) return "Chờ chốt sau Đợt 2";
  return mealHasBatches ? "Chưa có lô, chờ nhập Đợt 2" : "Chưa có lô, chờ nhập Đợt 1";
}

/**
 * Tách lô thành lô bếp thao tác được (Đang nấu / Đã nấu xong / Đã lưu mẫu) và món còn chờ.
 * Bỏ lô đã hủy.
 */
const WAIT_ORDER = [
  "Chưa có lô, chờ nhập Đợt 1",
  "Chờ kho duyệt lô",
  "Chưa có lô, chờ nhập Đợt 2",
  "Chờ chốt sau Đợt 2",
];

const rank = (reason) => {
  const i = WAIT_ORDER.indexOf(reason);
  return i < 0 ? WAIT_ORDER.length : i;
};

/**
 * Khối có cần nấu món này không: có suất, có mẻ sẵn sàng hoặc có mẻ đang chờ. Món riêng cho nhóm dị ứng nằm
 * trong thực đơn mọi khối nhưng chỉ khối có học sinh dị ứng mới có suất và mẻ; bản 0 suất của khối kia không
 * bao giờ có mẻ nên không được chặn thẻ gộp.
 */
const needsDish = (dish) =>
  Number(dish.portionStandard || 0) > 0 || Boolean(dish.readyBatchIds?.length) || Number(dish.waitingBatchCount || 0) > 0;

/**
 * Bếp nấu theo món, không chia theo khối: món trùng (cùng món, cùng bữa) ở nhiều thực đơn khối
 * gộp thành một thẻ, cộng suất và lớp chưa chốt; lý do chờ lấy lý do chặn sớm nhất trong các khối cần món
 * (không khối nào cần thì lấy trong mọi khối).
 */
export function mergePendingByDish(pending = []) {
  const groups = new Map();
  const reasons = new Map();
  for (const dish of pending) {
    const key = `${dish.mealType}:${dish.dishId || dish.id}`;
    const prev = groups.get(key);
    const reason = reasons.get(key) || { needed: false, need: undefined, any: undefined };
    reasons.set(key, reason);
    if (needsDish(dish)) {
      if (!reason.needed || rank(dish.waitReason) < rank(reason.need)) reason.need = dish.waitReason;
      reason.needed = true;
    }
    if (!prev || rank(dish.waitReason) < rank(reason.any)) reason.any = dish.waitReason;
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
  }
  for (const [key, group] of groups) {
    const reason = reasons.get(key);
    group.waitReason = reason.needed ? reason.need : reason.any;
  }
  return [...groups.values()];
}

/** Mẻ chính thức nhưng bếp chưa bấm "Nấu": nằm ở Danh sách món, chưa sang Đang nấu. */
const readyToCook = (batch) =>
  !ROUND_WAITING_STATUSES.has(batch.status) && batch.status !== "COMPLETED" && !isCookingStarted(batch);

/**
 * Thực đơn khối không cần nấu món: các lớp đã chốt suất mà món 0 suất và không có mẻ nào phục vụ thực đơn này,
 * vd. món riêng cho nhóm dị ứng ở khối không có học sinh dị ứng (hoặc học sinh dị ứng vắng). Chưa chốt hết lớp
 * thì vẫn giữ để chờ.
 */
const nothingToCook = (dish, live) =>
  dish.portionStandard !== undefined && Number(dish.portionStandard) === 0 &&
  Array.isArray(dish.unfinalizedClasses) &&
  !dish.unfinalizedClasses.length &&
  !live.some((batch) => servesDish(batch, dish));

export function splitRoundBatches(formattedBatches, todayDishes) {
  const live = formattedBatches.filter((batch) => batch.status !== "CANCELLED");
  const batches = live.filter((batch) => !ROUND_WAITING_STATUSES.has(batch.status) && !readyToCook(batch));
  const pending = todayDishes
    .filter((dish) => !nothingToCook(dish, live))
    .map((dish) => ({ dish, ready: live.filter((batch) => readyToCook(batch) && servesDish(batch, dish)) }))
    // Món còn mẻ sẵn sàng nấu vẫn ở Danh sách món, kể cả khi đã có mẻ khác đang nấu.
    .filter(({ dish, ready }) => ready.length || !batches.some((batch) => servesDish(batch, dish)))
    .map(({ dish, ready }) => {
      if (ready.length)
        return { ...dish, waitingBatchCount: 0, readyBatchIds: ready.map((batch) => batch.id), waitReason: undefined };
      const waiting = live.filter((batch) => ROUND_WAITING_STATUSES.has(batch.status) && servesDish(batch, dish));
      const mealHasBatches = live.some((batch) => batch.mealType === dish.mealType);
      return { ...dish, waitingBatchCount: waiting.length, waitReason: waitReason(waiting, mealHasBatches) };
    });
  return { batches, pending };
}
