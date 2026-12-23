import { mealLabel } from "../../../../utils/schoolMeals.js";
import { safeExplorerUrl } from "../../../../services/BlockchainProofService/adapter.js";
import {
  RECORD_STATES,
  GAP_STATES,
  recordStateCode,
  proofDifferences,
  storedHashNote,
  worstStateCode,
  linkLabel,
  linkStateCode,
  LINK_STATUS_LABELS,
  LINK_RESULT_NOTES,
  LINK_SOURCE_NOTES,
  versionLabel,
  correctionCount,
  supersededNote,
} from "../../../../services/BlockchainProofService/verification.js";

/**
 * Chuẩn hóa `traceData` (GET /meal-traceability/grade) thành 5 chặng cho
 * TraceabilityBlockchainCard. Chỉ dùng dữ liệu thật: chặng chưa có bằng chứng
 * thì hiện "Chưa ghi nhận", không bao giờ điền hash / số khối giả.
 *
 * `checked = true` nghĩa là dữ liệu vừa được kiểm chứng trực tiếp với
 * blockchain trong lượt xem này (`verify=true`). Khi `checked = false`, kết
 * quả kiểm chứng lưu sẵn trong DB bị bỏ qua — chỉ lượt kiểm vừa chạy mới được
 * phép nói "đã xác thực". Trang tự kiểm chứng ngay khi mở; `checking = true`
 * là mấy giây chờ kết quả đó.
 */

export function formatStepTime(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  const hours = String(d.getHours()).padStart(2, "0");
  const mins = String(d.getMinutes()).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${hours}:${mins} ${day}/${month}/${d.getFullYear()}`;
}

/** Trả về "HH:MM" từ ISO string, dùng để ghép khoảng giờ. */
function formatTimeOnly(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * Hiển thị khoảng thời gian phân bổ.
 * - Cùng giờ / chỉ có first: "09:00 23/11/2026"
 * - Khác giờ: "09:00 – 11:30 23/11/2026"
 */
export function formatDistributionTimeRange(firstIso, lastIso) {
  if (!firstIso) return "";
  const first = formatTimeOnly(firstIso);
  const last = lastIso && lastIso !== firstIso ? formatTimeOnly(lastIso) : "";
  const datePart = formatStepTime(firstIso).split(" ").slice(1).join(" "); // "DD/MM/YYYY"
  return last ? `${first} – ${last} ${datePart}` : `${first} ${datePart}`;
}

export function formatShortHash(hash) {
  if (!hash || typeof hash !== "string") return "";
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 8)}...${hash.slice(-6)}`;
}

const INSPECTION_ROLE_LABELS = {
  SCHOOL_KITCHEN_STAFF: "Nhân viên bếp",
  PARENTS_COMMITTEE: "Ban phụ huynh",
  INGREDIENT_MANAGEMENT_DEPARTMENT: "Bộ phận quản lý nguyên liệu",
  SCHOOL_NUTRITION_OFFICER: "Cán bộ dinh dưỡng",
  SCHOOL_MANAGEMENT_BOARD: "Ban Giám hiệu",
};

export function inspectionRoleLabel(approval) {
  return (
    INSPECTION_ROLE_LABELS[approval?.roleCode] ||
    approval?.roleName ||
    "Ảnh kiểm nhận"
  );
}

const TX_STATUS_LABELS = {
  CONFIRMED: "Đã ghi lên blockchain",
  SUBMITTED: "Đang ghi lên blockchain",
  PREPARED: "Chờ ghi lên blockchain",
  FAILED: "Ghi lên blockchain thất bại",
};

/**
 * Bảng nhãn, bảy trạng thái bằng chứng và chín kết quả liên kết nay nằm ở
 * `services/BlockchainProofService/verification.js`: màn truy xuất ngược đọc
 * cùng dữ liệu nên phải đọc cùng một bộ nhãn. Re-export để các component của
 * màn này không phải đổi đường import.
 */
export {
  RECORD_STATES,
  recordStateCode,
  storedHashNote,
  worstStateCode,
  LINK_STATUS_LABELS,
  LINK_RESULT_NOTES,
  LINK_SOURCE_NOTES,
};

function toLinks(node) {
  if (!Array.isArray(node.links)) return [];
  const links = node.links.map((link) => {
    const result = linkStateCode(link);
    return {
      field: link.field,
      label: linkLabel(link.field, node.kind),
      status: link.status,
      result,
      sourceState: link.sourceState || null,
      live: link.live === true,
      sourceNote:
        LINK_RESULT_NOTES[result] || LINK_SOURCE_NOTES[link.sourceState] || null,
      // Nguồn đã có phiên bản mới hơn phiên bản được niêm phong. Liên kết vẫn
      // hợp lệ: niêm phong một phiên bản cũ là đúng.
      supersededNote: supersededNote(link),
    };
  });
  // Nhiều lô cùng trỏ về biên bản kiểm nhận: đánh số để phân biệt, không lộ id nội bộ.
  const counts = new Map();
  links.forEach((l) => counts.set(l.label, (counts.get(l.label) || 0) + 1));
  const seen = new Map();
  return links.map((l) => {
    if ((counts.get(l.label) || 0) <= 1) return l;
    const n = (seen.get(l.label) || 0) + 1;
    seen.set(l.label, n);
    return { ...l, label: `${l.label} (lô ${n})` };
  });
}

function toRecord(node, label, { checked = false, checking = false } = {}) {
  const code = recordStateCode(node, checked);
  const stateCode = code === "UNCHECKED" && checking ? "CHECKING" : code;
  return {
    id: node.id,
    kind: node.kind,
    recordId: node.recordId || null,
    label,
    stateCode,
    state: RECORD_STATES[stateCode],
    blockchainStatus:
      TX_STATUS_LABELS[node.transactionStatus] || node.transactionStatus,
    transactionStatus: node.transactionStatus,
    eventType: node.eventType,
    version: Number.isInteger(node.version) ? node.version : null,
    versionLabel: versionLabel(node.version),
    recordedTime: formatStepTime(node.recordedAt || node.createdAt),
    dataHash: node.dataHash,
    shortHash: formatShortHash(node.dataHash),
    txHash: node.transactionHash || null,
    shortTxHash: formatShortHash(node.transactionHash || ""),
    blockNumber: node.blockNumber,
    networkName: node.networkName || null,
    explorerUrl: safeExplorerUrl(node.explorerUrl),
    verificationStatus: checked ? node.verificationStatus || null : null,
    verificationResult: checked ? node.verificationResult || null : null,
    verifiedAt: checked ? node.verifiedAt || null : null,
    dataResult: checked ? node.verification?.dataResult || null : null,
    storedHashNote: storedHashNote(node, checked),
    // "Đã thay đổi gì" của một bằng chứng không khớp; trang công khai chỉ có nhãn.
    differences: checked ? proofDifferences(node.verification) : null,
    links: toLinks(node),
  };
}

const unique = (values) => [...new Set(values.filter(Boolean))];

/**
 * Một bản ghi được điều chỉnh có nhiều phiên bản bằng chứng (bản gốc, điều chỉnh
 * lần 1, lần 2…). Mỗi bản ghi chỉ hiện một dòng, là bản đang có hiệu lực (phiên
 * bản mới nhất); mọi phiên bản nằm trong `history` để hộp bằng chứng liệt kê.
 * Ba dòng giống hệt nhau khiến người xem tưởng có ba lô hàng.
 *
 * Nhãn của dòng lấy mức nặng nhất trong mọi phiên bản: một bản cũ bị lệch vẫn
 * phải lộ ra ngoài. Mỗi mục trong `history` giữ nhãn riêng của phiên bản đó, nên
 * hộp bằng chứng mở đúng kết luận của từng bản.
 */
export function latestVersions(records) {
  const groups = new Map();
  records.forEach((record) => {
    const key = `${record.kind}:${record.recordId || record.id}:${record.eventType}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  });

  return [...groups.values()].map((versions) => {
    const sorted = [...versions].sort(
      (a, b) => (a.version || 0) - (b.version || 0),
    );
    const latest = sorted[sorted.length - 1];
    const corrections = correctionCount(latest.version);
    if (sorted.length === 1) return { ...latest, corrections, history: [] };
    const history = sorted.map((version) => ({
      ...version,
      corrections,
      latestId: latest.id,
    }));
    history.forEach((entry) => {
      entry.history = history;
    });
    const worst = worstStateCode(sorted.map((version) => version.stateCode));
    return {
      ...latest,
      corrections,
      history,
      stateCode: worst,
      state: RECORD_STATES[worst],
    };
  });
}

/**
 * Phân đợt nhập theo dữ liệu thật: mỗi `batchNo` có thật là một đợt; phiếu
 * không có `batchNo` gom vào một nhóm "Giao hàng". Không tạo thẻ đợt rỗng,
 * không chia đôi danh sách theo thời gian nữa (BC-05 Q5).
 */
function buildDeliveryRounds(suppliers, declaredNodes, inspectedNodes, view) {
  const entries = [];
  suppliers.forEach((supplier) => {
    (supplier.deliveries || []).forEach((delivery) => {
      const label = `${supplier.name}${delivery.deliveryNo ? ` · ${delivery.deliveryNo}` : ""}`;
      entries.push({
        delivery,
        supplier: {
          id: supplier.id,
          name: supplier.name,
          taxCode: supplier.taxCode,
          address: supplier.address,
          certifications: supplier.certifications || [],
        },
        declarationProofs: declaredNodes
          .filter((n) => n.recordId === delivery.id)
          .map((n) => toRecord(n, label, view)),
        inspectionProofs: inspectedNodes
          .filter((n) => n.recordId === delivery.id)
          .map((n) => toRecord(n, label, view)),
      });
    });
  });

  const timeKey = (entry) =>
    entry.delivery.arrivedAt ||
    entry.delivery.receivedAt ||
    entry.delivery.expectedArrivalAt ||
    "9999";

  const sorted = [...entries].sort((a, b) =>
    String(timeKey(a)).localeCompare(String(timeKey(b))),
  );

  const byBatch = new Map();
  const noBatch = [];
  sorted.forEach((entry) => {
    const batchNo = entry.delivery.batchNo;
    if (Number.isInteger(batchNo) && batchNo > 0) {
      if (!byBatch.has(batchNo)) byBatch.set(batchNo, []);
      byBatch.get(batchNo).push(entry);
    } else {
      noBatch.push(entry);
    }
  });

  const rounds = [...byBatch.keys()]
    .sort((a, b) => a - b)
    .map((batchNo) => ({
      key: `round-${batchNo}`,
      roundNumber: batchNo,
      title: `Đợt nhập hàng ${batchNo}`,
      items: byBatch.get(batchNo),
    }));
  if (noBatch.length > 0) {
    rounds.push({
      key: "round-none",
      roundNumber: null,
      title: byBatch.size > 0 ? "Nhập kho trước đó" : "Giao hàng",
      items: noBatch,
    });
  }
  return rounds;
}

/** 5 chặng blockchain của món đang chọn, chung cho mọi lớp của khối. */
export function buildBlockchainSteps(
  traceData,
  activeDish,
  schoolMeals = [],
  { checked = false, checking = false } = {},
) {
  if (!traceData) return [];
  const view = { checked, checking };

  const chain = traceData.blockchainProof;
  const nodes = Array.isArray(chain?.nodes) ? chain.nodes : [];
  const suppliers = Array.isArray(activeDish?.suppliers)
    ? activeDish.suppliers
    : [];
  const batches = Array.isArray(activeDish?.batches) ? activeDish.batches : [];

  const deliveries = new Map();
  suppliers.forEach((s) =>
    (s.deliveries || []).forEach((d) =>
      deliveries.set(d.id, { ...d, supplierName: s.name }),
    ),
  );
  const deliveryIds = [...deliveries.keys()];
  const batchIds = unique(batches.map((b) => b?.cookingBatchId));
  const samples = batches.map((b) => b?.retainedSample).filter(Boolean);
  // Số lô nguyên liệu khác nhau đã dùng cho món này, không cộng trùng khi một lô
  // được dùng ở nhiều mẻ.
  const batchLotCount = unique(
    batches.flatMap((b) =>
      (Array.isArray(b?.lots) ? b.lots : []).map((l) => l?.ingredientLotId),
    ),
  ).length;
  const sampleIds = unique(samples.map((s) => s.id));
  // Công đoạn đã niêm phong mà không có bằng chứng, kèm lý do (BC-08).
  const gaps = Array.isArray(chain?.verification?.coverage?.gaps)
    ? chain.verification.coverage.gaps
    : [];

  const pick = (kind, ids, eventTypes) =>
    nodes.filter(
      (n) =>
        n.kind === kind &&
        (!ids || ids.includes(n.recordId)) &&
        (!eventTypes || eventTypes.includes(n.eventType)),
    );

  const deliveryLabel = (id) => {
    const d = deliveries.get(id);
    return d
      ? `${d.supplierName}${d.deliveryNo ? ` · ${d.deliveryNo}` : ""}`
      : "";
  };
  const batchLabel = (id) =>
    batches.find((b) => b?.cookingBatchId === id)?.batchCode || "";

  const supplierNames = unique(suppliers.map((s) => s.name));
  const dishName = activeDish?.dishName || "";
  const meal = traceData.meal || {};
  const gradeName = traceData.grade?.name || "khối";
  const deliver = activeDish?.process?.deliver || {};
  const earliest = (values) =>
    values.filter(Boolean).sort((a, b) => new Date(a) - new Date(b))[0] ||
    null;

  const declared = pick("delivery-declarations", deliveryIds);
  const inspected = pick("deliveries", deliveryIds);
  const cooked = pick("cooking-batches", batchIds);
  const stored = pick("retained-samples", sampleIds, ["SAMPLE_STORED"]);
  const disposed = pick("retained-samples", sampleIds, ["SAMPLE_DISPOSED"]);
  const distributed = pick("meal-distributions", null);

  const deliveryList = [...deliveries.values()];
  const done = {
    delivered: deliveryList.length > 0 || declared.length > 0,
    inspected:
      deliveryList.some((d) => d.status === "RECEIVED" || d.receivedAt) ||
      inspected.length > 0,
    cooked: batches.some((b) => b?.completedAt) || cooked.length > 0,
    sampled: samples.length > 0 || stored.length > 0,
    distributed: Boolean(deliver.distributed || deliver.firstDistributedAt),
  };

  const inspectionPhotos = [];
  deliveries.forEach((del) => {
    (del.approvals || []).forEach((approval, index) => {
      if (!approval?.photoUrl) return;
      inspectionPhotos.push({
        id: `${del.id}-${approval.roleCode || index}-${approval.decidedAt || ""}`,
        photoUrl: approval.photoUrl,
        photoHash: approval.photoHash,
        label: inspectionRoleLabel(approval),
        caption: `${del.supplierName}${del.deliveryNo ? ` · ${del.deliveryNo}` : ""}`,
        title: `Minh chứng kiểm nhận: ${inspectionRoleLabel(approval)}`,
      });
    });
  });

  // sampleId → batchCode để hiển thị label phân biệt khi có nhiều mẫu
  const sampleBatchCode = new Map();
  batches.forEach((b) => {
    if (b?.retainedSample?.id && b.batchCode) {
      sampleBatchCode.set(b.retainedSample.id, b.batchCode);
    }
  });

  const sampleLabel = (node, eventType) => {
    const batchCode = sampleBatchCode.get(node.recordId);
    const action = eventType === "SAMPLE_DISPOSED" ? "Tiêu huỷ mẫu" : "Lưu mẫu";
    return batchCode ? `${action} · ${batchCode}` : action;
  };

  const samplePhotos = batches
    .filter((b) => b?.retainedSample?.photoUrl)
    .map((b) => ({
      id: b.retainedSample.id,
      photoUrl: b.retainedSample.photoUrl,
      label: b.batchCode || "—",
      caption: formatStepTime(b.retainedSample.sampledAt),
      title: `Ảnh niêm phong mẫu: ${dishName}${b.batchCode ? ` · ${b.batchCode}` : ""}`,
    }));

  const deliveryRounds =
    suppliers.length > 0
      ? buildDeliveryRounds(suppliers, declared, inspected, view)
      : [];
  const supplierVehicles = suppliers.map((s) => ({
    id: s.id || s.name,
    name: s.name,
    plates: unique((s.deliveries || []).map((d) => d.vehiclePlate)),
  }));

  const gapRows = (kind, ids, labelOf) =>
    gaps
      .filter((g) => g.kind === kind && ids.includes(g.recordId))
      .map((g) => ({
        id: `gap-${kind}-${g.recordId}`,
        label: labelOf(g.recordId),
        reason: g.reason,
        state: GAP_STATES[g.reason] || GAP_STATES.UNKNOWN,
        note: g.message || null,
      }));

  const withStepState = (step) => {
    const records = Array.isArray(step.records) ? step.records : [];
    const stepGaps = Array.isArray(step.gaps) ? step.gaps : [];
    const code = worstStateCode(records.map((r) => r.stateCode));
    // Chặng không có bằng chứng nào: huy hiệu nói lý do thay vì "Chưa ghi nhận".
    // "Thiếu bằng chứng" nặng hơn hai lý do còn lại nên được ưu tiên.
    const gapState =
      records.length === 0 && stepGaps.length > 0
        ? (stepGaps.find((g) => g.reason === "MISSING") ||
            stepGaps.find((g) => g.reason === "UNKNOWN") ||
            stepGaps[0]
          ).state
        : null;
    return {
      ...step,
      gaps: stepGaps,
      stepStateCode: code,
      stepState: code ? RECORD_STATES[code] : gapState,
    };
  };

  const deliverClasses = (Array.isArray(deliver.classes) ? deliver.classes : [])
    .filter((c) => c?.className)
    .map((c) => {
      const time = formatStepTime(c.distributedAt);
      const statusText = time
        ? `Đã phát ${time}`
        : c.status === "DISTRIBUTED" || c.status === "FINALIZED"
          ? "Đã phát"
          : "Đã phân bổ";
      return {
        classId: c.classId || c.className,
        className: c.className,
        status: c.status || "ALLOCATED",
        distributedAt: c.distributedAt || null,
        label: `Lớp ${c.className.replace(/^Lớp\s+/i, "")} · ${statusText}`,
      };
    });

  return [
    withStepState({
      id: "step-1",
      done: done.delivered,
      emptyTimeText: "Chưa có thời gian giao hàng",
      shortLabel: "NCC xuất hàng",
      title: "Nhà cung cấp xuất hàng",
      subtitle: supplierNames.join(", ") || "Chưa có đơn giao hàng",
      badges: [],
      supplierVehicles,
      timeStr: formatStepTime(
        earliest(declared.map((n) => n.createdAt)) ||
          earliest([...deliveries.values()].map((d) => d.expectedArrivalAt)),
      ),
      iconType: "truck",
      innerTitle: "Nhà cung cấp khai báo giao hàng",
      deliveryRounds,
      records: latestVersions(
        declared.map((n) => toRecord(n, deliveryLabel(n.recordId), view)),
      ),
    }),
    withStepState({
      id: "step-2",
      done: done.inspected,
      emptyTimeText: "Chưa kiểm nhận",
      shortLabel: "Kiểm nhận",
      title: "Trường kiểm nhận nguyên liệu",
      subtitle: supplierNames.join(", ") || "Chưa có dữ liệu kiểm nhận",
      supplierNames,
      badges: [],
      timeStr: formatStepTime(
        earliest([...deliveries.values()].map((d) => d.receivedAt)),
      ),
      iconType: "check",
      innerTitle: "",
      photos: inspectionPhotos,
      records: latestVersions(
        inspected.map((n) => toRecord(n, deliveryLabel(n.recordId), view)),
      ),
      gaps: gapRows("deliveries", deliveryIds, deliveryLabel),
    }),
    withStepState({
      id: "step-3",
      done: done.cooked,
      emptyTimeText: "Chưa chế biến xong",
      shortLabel: "Chế biến",
      title: "Bếp hoàn thành chế biến",
      subtitle: dishName,
      badges: [
        // `batches` là mẻ nấu, không phải lô. Nhãn cũ ghi "N lô" nên người đọc
        // hiểu sai thành số lô nguyên liệu — nay lô thật đã hiện trên trang.
        batches.length > 0 ? `${batches.length} mẻ` : "Chưa chế biến",
        batchLotCount > 0 ? `${batchLotCount} lô nguyên liệu` : null,
      ].filter(Boolean),
      timeStr: formatStepTime(earliest(batches.map((b) => b?.completedAt))),
      iconType: "cooking",
      innerTitle: "Bếp chế biến hoàn thành lô nấu",
      records: latestVersions(
        cooked.map((n) => toRecord(n, batchLabel(n.recordId), view)),
      ),
      gaps: gapRows("cooking-batches", batchIds, batchLabel),
    }),
    withStepState({
      id: "step-4",
      done: done.sampled,
      emptyTimeText: "Chưa lưu mẫu",
      shortLabel: "Lưu mẫu",
      title: "Lưu mẫu thức ăn",
      // Không lặp lại tên món ăn đã hiện ở đầu trang và chặng Chế biến.
      subtitle: "",
      badges: [
        samples.length > 0 ? `${samples.length} mẫu` : "Chưa lưu mẫu",
      ],
      timeStr: formatStepTime(earliest(samples.map((s) => s.sampledAt))),
      iconType: "sample",
      innerTitle: "Niêm phong lưu mẫu thức ăn",
      photos: samplePhotos,
      // Tiêu hủy mẫu là các dòng riêng sau các dòng lưu mẫu, không trộn thứ tự.
      records: latestVersions([
        ...stored.map((n) => toRecord(n, sampleLabel(n, n.eventType), view)),
        ...disposed.map((n) => toRecord(n, sampleLabel(n, n.eventType), view)),
      ]),
      gaps: gapRows("retained-samples", sampleIds, (id) =>
        sampleLabel({ recordId: id }, "SAMPLE_STORED"),
      ),
    }),
    withStepState({
      id: "step-5",
      done: done.distributed,
      emptyTimeText: "Chưa phân bổ",
      shortLabel: "Phân bổ",
      title: "Phân bổ suất đến các lớp",
      subtitle: `${mealLabel(meal.mealType, schoolMeals, meal.mealName)} · ${gradeName}`,
      badges: [
        deliver.distributed
          ? "Đã phân bổ"
          : deliver.firstDistributedAt
            ? "Đang phân bổ"
            : "Chưa phân bổ",
        deliverClasses.length > 0 ? `${deliverClasses.length} lớp` : null,
      ].filter(Boolean),
      classes: deliverClasses,
      timeStr: formatDistributionTimeRange(
        deliver.firstDistributedAt,
        deliver.lastDistributedAt,
      ),
      iconType: "distribution",
      innerTitle: `Bằng chứng phân bổ suất toàn trường${
        meal.mealDate
          ? ` ngày ${String(meal.mealDate).split("-").reverse().join("/")}`
          : ""
      } (bao gồm ${gradeName})`,
      records: latestVersions(
        distributed.map((n) => toRecord(n, "Toàn trường", view)),
      ),
    }),
  ];
}

/** Mã bản ghi của các bằng chứng thuộc một món: chuyến giao, mẻ nấu, mẫu lưu. */
export function dishProofScope(dish) {
  const deliveryIds = new Set();
  (Array.isArray(dish?.suppliers) ? dish.suppliers : []).forEach((s) =>
    (s?.deliveries || []).forEach((d) => d?.id && deliveryIds.add(d.id)),
  );
  const batches = Array.isArray(dish?.batches) ? dish.batches : [];
  return {
    deliveryIds,
    batchIds: new Set(batches.map((b) => b?.cookingBatchId).filter(Boolean)),
    sampleIds: new Set(
      batches.map((b) => b?.retainedSample?.id).filter(Boolean),
    ),
  };
}

/** Bằng chứng (hoặc công đoạn thiếu) có nằm trong các chặng của món không. */
function inDishScope(scope, kind, recordId) {
  if (kind === "delivery-declarations" || kind === "deliveries")
    return scope.deliveryIds.has(recordId);
  if (kind === "cooking-batches") return scope.batchIds.has(recordId);
  if (kind === "retained-samples") return scope.sampleIds.has(recordId);
  // Phân bổ suất là chung cho cả bữa, nên thuộc mọi món.
  return kind === "meal-distributions";
}

const linkTone = (link) => LINK_STATUS_LABELS[linkStateCode(link)]?.tone;

/** Bằng chứng tự nó sai lệch: dữ liệu không khớp, không hợp lệ, hoặc có liên kết đứt. */
function proofIssue(node, checked) {
  if (!checked) return null;
  const code = recordStateCode(node, checked);
  if (code === "MISMATCH" || code === "INVALID_PROOF") return "data";
  const links = Array.isArray(node.links) ? node.links : [];
  return links.some((l) => linkTone(l) === "error") ? "link" : null;
}

/**
 * Tổng quan xác thực toàn chuỗi (đợt 1): chỉ đếm theo nhãn, không tự suy ra
 * "VERIFIED" từ cờ `intact` (cờ này bỏ sót bằng chứng thiếu). Một trong ba
 * câu: phát hiện sai lệch / chưa thể kiểm chứng / các bằng chứng đã kiểm đều
 * khớp.
 *
 * Trang tự kiểm chứng khi mở, không có nút để người xem phải hiểu: `checking`
 * là lúc đang chờ, `failed` là lượt tự kiểm không chạy được (chỉ khi đó mới có
 * nút Thử lại), `verifiedAt` là lúc trang nhận được kết quả.
 *
 * Có `dish` thì khung tổng chỉ nói về món đang xem, giống các chặng bên dưới:
 * sai lệch ở món khác không làm món này đỏ, mà được nhắc riêng trong
 * `otherDishes` (các món còn lại của `dishes` có sai lệch nằm ngoài món đang xem).
 * Khi backend báo sai lệch mà không chỉ ra được bằng chứng nào, giữ kết quả của
 * cả bữa để không bao giờ giấu một sai lệch.
 */
export function buildVerificationSummary(
  traceData,
  {
    checked = false,
    checking = false,
    failed = false,
    verifiedAt = null,
    dish = null,
    dishes = null,
  } = {},
) {
  const error = traceData?.blockchainProofError || null;
  const allNodes = Array.isArray(traceData?.blockchainProof?.nodes)
    ? traceData.blockchainProof.nodes
    : [];
  // Backend tổng hợp bốn chiều và một `chainResult` (specs/blockchain-verification).
  // Dùng kết quả đó thay vì tự suy ra từ các con số đếm được, để giao diện và API
  // không nói khác nhau. Khi backend chưa trả, quay về cách đếm cũ.
  const chain = traceData?.blockchainProof?.verification || null;
  const allGaps = Array.isArray(chain?.coverage?.gaps)
    ? chain.coverage.gaps
    : [];

  const issueNodes = allNodes.filter((n) => proofIssue(n, checked));
  const scope =
    dish &&
    (chain?.chainResult !== "INTEGRITY_VIOLATION" || issueNodes.length > 0)
      ? dishProofScope(dish)
      : null;
  const nodes = scope
    ? allNodes.filter((n) => inDishScope(scope, n.kind, n.recordId))
    : allNodes;
  const gaps = scope
    ? allGaps.filter((g) => inDishScope(scope, g.kind, g.recordId))
    : allGaps;
  const otherDishes = scope
    ? (Array.isArray(dishes) ? dishes : [])
        .filter((d) => d && d.dishId !== dish.dishId)
        .filter((d) => {
          const other = dishProofScope(d);
          return issueNodes.some(
            (n) =>
              inDishScope(other, n.kind, n.recordId) &&
              !inDishScope(scope, n.kind, n.recordId),
          );
        })
        .map((d) => ({ dishId: d.dishId, dishName: d.dishName || "Món khác" }))
    : [];
  const gapCount = (reason) => gaps.filter((g) => g.reason === reason).length;
  // Backend liệt kê từng phiên bản điều chỉnh, và không kèm `recordId`. Một bản
  // ghi điều chỉnh hai lần vẫn là một bản ghi, nên đếm theo bản ghi từ các bằng
  // chứng; chỉ khi bằng chứng thiếu `recordId` mới quay về số phiên bản.
  const correctedNodes = nodes.filter((n) => correctionCount(n.version) > 0);
  const correctedRecords = correctedNodes.every((n) => n.recordId)
    ? new Set(
        correctedNodes.map((n) => `${n.kind}:${n.recordId}:${n.eventType}`),
      ).size
    : chain?.corrections?.length || 0;

  const counts = {
    verified: 0,
    mismatched: 0,
    unverifiable: 0,
    pending: 0,
    missing: 0,
    unchecked: 0,
  };
  let lastVerifiedAt = null;
  nodes.forEach((node) => {
    const code = recordStateCode(node, checked);
    if (code === "VERIFIED") counts.verified += 1;
    // "Bằng chứng không hợp lệ" và "dữ liệu không khớp" là hai nhãn khác nhau trên
    // giao diện, nhưng với người đọc tổng quan thì cùng là một sai lệch.
    else if (code === "MISMATCH" || code === "INVALID_PROOF")
      counts.mismatched += 1;
    else if (code === "UNVERIFIABLE") counts.unverifiable += 1;
    else if (code === "PENDING") counts.pending += 1;
    else if (code === "MISSING") counts.missing += 1;
    else counts.unchecked += 1;
    if (checked && node.verifiedAt) {
      if (!lastVerifiedAt || node.verifiedAt > lastVerifiedAt)
        lastVerifiedAt = node.verifiedAt;
    }
  });

  const summaryOf = (tone, headline, detail, withTime = true, canRetry = false) => ({
    checked,
    checking: checking && !checked,
    canRetry,
    tone,
    headline,
    detail,
    counts,
    total: nodes.length,
    chainResult: chain?.chainResult || null,
    coverage: chain?.coverage || null,
    corrections: correctedRecords,
    otherDishes: checked ? otherDishes : [],
    verifiedAtText: withTime ? formatStepTime(verifiedAt || lastVerifiedAt) : "",
  });

  if (error)
    return summaryOf(
      "warning",
      "Chưa thể kiểm chứng với blockchain",
      error,
      false,
    );
  // Trường tắt ghi blockchain cho cả bữa: nói thẳng lý do, không để người xem
  // tưởng bằng chứng bị mất (BC-08).
  if (
    nodes.length === 0 &&
    gaps.length > 0 &&
    gaps.every((g) => g.reason === "POLICY_OFF")
  )
    return summaryOf(
      "neutral",
      "Bữa này không ghi blockchain",
      "Trường không ghi blockchain giai đoạn này theo chính sách của trường.",
      false,
    );
  if (nodes.length === 0)
    return summaryOf(
      "neutral",
      "Chưa có bằng chứng blockchain cho bữa này",
      null,
      false,
    );
  if (!checked && checking)
    return summaryOf(
      "info",
      "Đang kiểm chứng với blockchain…",
      "Hệ thống đang đối chiếu từng bước của bữa ăn với bản đã niêm phong, chỉ mất vài giây.",
      false,
    );
  if (!checked && failed)
    return summaryOf(
      "warning",
      "Chưa kiểm chứng được lúc này",
      "Không kết nối được để đối chiếu với blockchain. Đây không phải dấu hiệu dữ liệu bị sửa.",
      false,
      true,
    );
  if (!checked)
    return summaryOf(
      "neutral",
      "Chưa kiểm chứng với blockchain",
      "Kết quả đối chiếu với bản đã niêm phong trên blockchain sẽ hiện ở đây.",
      false,
    );

  const leftovers = () => {
    const parts = [];
    if (counts.pending > 0) parts.push(`${counts.pending} đang ghi nhận`);
    if (counts.missing > 0) parts.push(`${counts.missing} thiếu bằng chứng`);
    if (counts.unverifiable > 0)
      parts.push(`${counts.unverifiable} chưa kiểm được`);
    if (gapCount("MISSING") > 0)
      parts.push(`${gapCount("MISSING")} công đoạn thiếu bằng chứng`);
    if (gapCount("UNKNOWN") > 0)
      parts.push(`${gapCount("UNKNOWN")} công đoạn chưa xác định`);
    const left = parts.length > 0 ? `Còn ${parts.join(" · ")}.` : null;
    const off = gapCount("POLICY_OFF");
    const offText =
      off > 0
        ? `${off} công đoạn không ghi blockchain theo chính sách của trường.`
        : null;
    return [left, offText].filter(Boolean).join(" ") || null;
  };

  // Kết quả của món đang xem: sai lệch ở món khác không tính, nhưng món này
  // chỉ được nói "toàn bộ khớp" khi không còn gì dang dở.
  const scopedResult = () => {
    if (chain.chainResult === "UNVERIFIABLE") return "UNVERIFIABLE";
    if (nodes.some((n) => proofIssue(n, checked))) return "INTEGRITY_VIOLATION";
    if (chain.chainResult !== "INTEGRITY_VIOLATION") return chain.chainResult;
    const incomplete =
      counts.pending + counts.missing + counts.unverifiable + counts.unchecked >
        0 ||
      gaps.length > 0 ||
      nodes.some((n) =>
        (Array.isArray(n.links) ? n.links : []).some((l) =>
          ["warning", "info"].includes(linkTone(l)),
        ),
      );
    return incomplete ? "PARTIALLY_VERIFIED" : "VERIFIED";
  };

  if (chain?.chainResult) {
    const result = scope ? scopedResult() : chain.chainResult;
    if (result === "INTEGRITY_VIOLATION") {
      const linkOnly = scope
        ? counts.mismatched === 0
        : chain.linkIntegrity?.broken > 0 && counts.mismatched === 0;
      const reason = scope
        ? linkOnly
          ? ""
          : "Dữ liệu hiện tại của món này không khớp với bằng chứng đã ghi trên blockchain"
        : String(chain.reason || "").trim().replace(/\.+$/, "");
      return summaryOf(
        "error",
        // Một liên kết đứt mà dữ liệu từng chặng vẫn khớp là một câu chuyện khác
        // với dữ liệu bị sửa; nói đúng cái nào để người đọc biết đi tìm ở đâu.
        linkOnly
          ? "Phát hiện sai lệch liên kết giữa các chặng"
          : "Phát hiện sai lệch dữ liệu",
        reason
          ? `${reason}. Xem chi tiết ở từng chặng bên dưới.`
          : "Xem chi tiết ở từng chặng bên dưới.",
      );
    }
    if (result === "UNVERIFIABLE")
      return summaryOf("warning", "Chưa thể kiểm chứng", chain.reason, true, true);
    if (result === "PARTIALLY_VERIFIED")
      return summaryOf(
        "success",
        "Các bằng chứng đã kiểm đều khớp",
        leftovers() || (scope ? null : chain.reason),
      );
    return summaryOf(
      "success",
      "Toàn bộ chuỗi khớp Blockchain",
      correctedRecords
        ? `Có ${correctedRecords} bản ghi đã được điều chỉnh có Ban Giám hiệu duyệt; điều chỉnh không làm chuỗi mất hiệu lực.`
        : null,
    );
  }

  if (counts.mismatched > 0)
    return summaryOf(
      "error",
      "Phát hiện sai lệch dữ liệu",
      "Dữ liệu hiện tại không khớp với bằng chứng đã ghi trên blockchain. Xem chi tiết ở từng chặng bên dưới.",
    );
  if (counts.verified === 0 && counts.unverifiable > 0)
    return summaryOf(
      "warning",
      "Chưa thể kiểm chứng",
      "Không đối chiếu được với blockchain. Vui lòng thử lại sau.",
      true,
      true,
    );
  return summaryOf(
    "success",
    "Các bằng chứng đã kiểm đều khớp",
    leftovers(),
  );
}
