import { mealLabel } from "../../../../utils/schoolMeals.js";
import { safeExplorerUrl } from "../../../../services/BlockchainProofService/adapter.js";

/**
 * Chuẩn hóa `traceData` (GET /meal-traceability/grade) thành 5 chặng cho
 * TraceabilityBlockchainCard. Chỉ dùng dữ liệu thật: chặng chưa có bằng chứng
 * thì hiện "Chưa ghi nhận", không bao giờ điền hash / số khối giả.
 *
 * `checked = true` nghĩa là dữ liệu vừa được kiểm chứng trực tiếp với
 * blockchain trong lượt xem này (`verify=true`). Khi `checked = false`, kết
 * quả kiểm chứng lưu sẵn trong DB bị bỏ qua — chỉ lượt kiểm vừa chạy mới được
 * phép nói "đã xác thực".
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
 * Trạng thái một bằng chứng theo bảng nhãn BC-05 (đợt 1). Câu chữ không quy
 * kết: "không khớp" chứ không phải "gian lận". Thứ tự trong RECORD_SEVERITY
 * quyết định huy hiệu của cả chặng (nặng nhất thắng).
 */
export const RECORD_STATES = {
  MISMATCH: { tone: "error", label: "Dữ liệu không khớp Blockchain" },
  MISSING: { tone: "warning", label: "Thiếu bằng chứng Blockchain" },
  UNVERIFIABLE: { tone: "warning", label: "Chưa thể kiểm chứng" },
  PENDING: { tone: "info", label: "Đang ghi nhận bằng chứng" },
  UNCHECKED: { tone: "neutral", label: "Chưa kiểm chứng" },
  VERIFIED: { tone: "success", label: "Đã xác thực Blockchain" },
};

const RECORD_SEVERITY = [
  "MISMATCH",
  "MISSING",
  "UNVERIFIABLE",
  "PENDING",
  "UNCHECKED",
  "VERIFIED",
];

/** Mã trạng thái của một nút bằng chứng; chỉ tin kết quả kiểm khi `checked`. */
export function recordStateCode(node, checked) {
  if (node.transactionStatus === "PREPARED" || node.transactionStatus === "SUBMITTED")
    return "PENDING";
  if (node.transactionStatus === "FAILED") return "MISSING";
  if (!checked) return "UNCHECKED";
  if (node.verificationStatus === "VERIFIED") return "VERIFIED";
  if (node.verificationStatus === "MISMATCH") return "MISMATCH";
  if (node.verificationStatus === "FAILED") return "UNVERIFIABLE";
  return "UNCHECKED";
}

/** Huy hiệu chặng: trạng thái nặng nhất trong các bản ghi, không còn "có một cái tốt là tốt". */
export function worstStateCode(codes) {
  for (const code of RECORD_SEVERITY) {
    if (codes.includes(code)) return code;
  }
  return null;
}

/** Nhãn liên kết nguồn theo đoạn cuối của tên trường trong payload. */
function linkLabel(field, kind) {
  const tail = String(field || "").split(".").pop();
  if (tail === "declarationHash") return "Khai báo giao hàng của nhà cung cấp";
  if (tail === "deliveryInspectionHash") return "Biên bản kiểm nhận nguyên liệu";
  if (tail === "cookingCompletedHash") return "Bằng chứng mẻ nấu";
  if (tail === "previousHash")
    return kind === "meal-distributions"
      ? "Lần phân bổ suất trước đó"
      : "Lần lưu mẫu trước đó";
  return tail || field;
}

export const LINK_STATUS_LABELS = {
  MATCH: { tone: "success", label: "Khớp" },
  MISMATCH: { tone: "error", label: "Không khớp" },
  NOT_LINKED: { tone: "neutral", label: "Chưa liên kết" },
};

export const LINK_SOURCE_NOTES = {
  CONFIRMED: null,
  PENDING: "Bằng chứng nguồn đang chờ ghi lên blockchain",
  FAILED: "Bằng chứng nguồn ghi lên blockchain chưa thành công",
  MISSING: "Không còn tìm thấy bằng chứng nguồn",
  NOT_LINKED: null,
};

function toLinks(node) {
  if (!Array.isArray(node.links)) return [];
  const links = node.links.map((link) => ({
    field: link.field,
    label: linkLabel(link.field, node.kind),
    status: link.status,
    sourceState: link.sourceState || null,
    sourceNote: LINK_SOURCE_NOTES[link.sourceState] || null,
  }));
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

function toRecord(node, label, checked) {
  const stateCode = recordStateCode(node, checked);
  return {
    id: node.id,
    label,
    stateCode,
    state: RECORD_STATES[stateCode],
    blockchainStatus:
      TX_STATUS_LABELS[node.transactionStatus] || node.transactionStatus,
    transactionStatus: node.transactionStatus,
    eventType: node.eventType,
    version: Number.isInteger(node.version) ? node.version : null,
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
    links: toLinks(node),
  };
}

const unique = (values) => [...new Set(values.filter(Boolean))];

/**
 * Phân đợt nhập theo dữ liệu thật: mỗi `batchNo` có thật là một đợt; phiếu
 * không có `batchNo` gom vào một nhóm "Giao hàng". Không tạo thẻ đợt rỗng,
 * không chia đôi danh sách theo thời gian nữa (BC-05 Q5).
 */
function buildDeliveryRounds(suppliers, declaredNodes, inspectedNodes, checked) {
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
          .map((n) => toRecord(n, label, checked)),
        inspectionProofs: inspectedNodes
          .filter((n) => n.recordId === delivery.id)
          .map((n) => toRecord(n, label, checked)),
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
      title: byBatch.size > 0 ? "Giao hàng khác" : "Giao hàng",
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
  { checked = false } = {},
) {
  if (!traceData) return [];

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
  const sampleIds = unique(samples.map((s) => s.id));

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
      ? buildDeliveryRounds(suppliers, declared, inspected, checked)
      : [];
  const supplierVehicles = suppliers.map((s) => ({
    id: s.id || s.name,
    name: s.name,
    plates: unique((s.deliveries || []).map((d) => d.vehiclePlate)),
  }));

  const withStepState = (step) => {
    const records = Array.isArray(step.records) ? step.records : [];
    const code = worstStateCode(records.map((r) => r.stateCode));
    return {
      ...step,
      stepStateCode: code,
      stepState: code ? RECORD_STATES[code] : null,
    };
  };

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
      records: declared.map((n) =>
        toRecord(n, deliveryLabel(n.recordId), checked),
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
      records: inspected.map((n) =>
        toRecord(n, deliveryLabel(n.recordId), checked),
      ),
    }),
    withStepState({
      id: "step-3",
      done: done.cooked,
      emptyTimeText: "Chưa chế biến xong",
      shortLabel: "Chế biến",
      title: "Bếp hoàn thành chế biến",
      subtitle: dishName,
      badges: [
        batches.length > 0 ? `${batches.length} lô` : "Chưa chế biến",
      ],
      timeStr: formatStepTime(earliest(batches.map((b) => b?.completedAt))),
      iconType: "cooking",
      innerTitle: "Bếp chế biến hoàn thành lô nấu",
      records: cooked.map((n) => toRecord(n, batchLabel(n.recordId), checked)),
    }),
    withStepState({
      id: "step-4",
      done: done.sampled,
      emptyTimeText: "Chưa lưu mẫu",
      shortLabel: "Lưu mẫu",
      title: "Lưu mẫu thức ăn",
      subtitle: dishName,
      badges: [
        samples.length > 0 ? `${samples.length} mẫu` : "Chưa lưu mẫu",
      ],
      timeStr: formatStepTime(earliest(samples.map((s) => s.sampledAt))),
      iconType: "sample",
      innerTitle: "Niêm phong lưu mẫu thức ăn",
      photos: samplePhotos,
      // Tiêu hủy mẫu là các dòng riêng sau các dòng lưu mẫu, không trộn thứ tự.
      records: [
        ...stored.map((n) => toRecord(n, sampleLabel(n, n.eventType), checked)),
        ...disposed.map((n) =>
          toRecord(n, sampleLabel(n, n.eventType), checked),
        ),
      ],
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
      ],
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
      records: distributed.map((n) => toRecord(n, "Toàn trường", checked)),
    }),
  ];
}

/**
 * Tổng quan xác thực toàn chuỗi (đợt 1): chỉ đếm theo nhãn, không tự suy ra
 * "VERIFIED" từ cờ `intact` (cờ này bỏ sót bằng chứng thiếu). Một trong ba
 * câu: phát hiện sai lệch / chưa thể kiểm chứng / các bằng chứng đã kiểm đều
 * khớp.
 */
export function buildVerificationSummary(traceData, { checked = false } = {}) {
  const error = traceData?.blockchainProofError || null;
  const nodes = Array.isArray(traceData?.blockchainProof?.nodes)
    ? traceData.blockchainProof.nodes
    : [];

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
    else if (code === "MISMATCH") counts.mismatched += 1;
    else if (code === "UNVERIFIABLE") counts.unverifiable += 1;
    else if (code === "PENDING") counts.pending += 1;
    else if (code === "MISSING") counts.missing += 1;
    else counts.unchecked += 1;
    if (checked && node.verifiedAt) {
      if (!lastVerifiedAt || node.verifiedAt > lastVerifiedAt)
        lastVerifiedAt = node.verifiedAt;
    }
  });

  if (error) {
    return {
      checked,
      tone: "warning",
      headline: "Chưa thể kiểm chứng với blockchain",
      detail: error,
      counts,
      total: nodes.length,
      verifiedAtText: "",
    };
  }
  if (nodes.length === 0) {
    return {
      checked,
      tone: "neutral",
      headline: "Chưa có bằng chứng blockchain cho bữa này",
      detail: null,
      counts,
      total: 0,
      verifiedAtText: "",
    };
  }
  if (!checked) {
    return {
      checked,
      tone: "neutral",
      headline: "Chưa kiểm chứng với blockchain",
      detail:
        "Bấm Kiểm chứng để đối chiếu dữ liệu đang hiển thị với bằng chứng đã ghi trên blockchain.",
      counts,
      total: nodes.length,
      verifiedAtText: "",
    };
  }
  if (counts.mismatched > 0) {
    return {
      checked,
      tone: "error",
      headline: "Phát hiện sai lệch dữ liệu",
      detail:
        "Dữ liệu hiện tại không khớp với bằng chứng đã ghi trên blockchain. Xem chi tiết ở từng chặng bên dưới.",
      counts,
      total: nodes.length,
      verifiedAtText: formatStepTime(lastVerifiedAt),
    };
  }
  if (counts.verified === 0 && counts.unverifiable > 0) {
    return {
      checked,
      tone: "warning",
      headline: "Chưa thể kiểm chứng",
      detail: "Không đối chiếu được với blockchain. Vui lòng thử lại sau.",
      counts,
      total: nodes.length,
      verifiedAtText: formatStepTime(lastVerifiedAt),
    };
  }
  const leftovers = [];
  if (counts.pending > 0) leftovers.push(`${counts.pending} đang ghi nhận`);
  if (counts.missing > 0) leftovers.push(`${counts.missing} thiếu bằng chứng`);
  if (counts.unverifiable > 0)
    leftovers.push(`${counts.unverifiable} chưa kiểm được`);
  return {
    checked,
    tone: "success",
    headline: "Các bằng chứng đã kiểm đều khớp",
    detail: leftovers.length > 0 ? `Còn ${leftovers.join(" · ")}.` : null,
    counts,
    total: nodes.length,
    verifiedAtText: formatStepTime(lastVerifiedAt),
  };
}
