/**
 * Chuẩn hóa `traceData` (GET /meal-traceability/grade) thành 5 chặng cho
 * TraceabilityBlockchainCard. Chỉ dùng dữ liệu thật: chặng chưa có bằng chứng
 * thì hiện "Chưa ghi nhận", không bao giờ điền hash / số khối giả.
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

export const MEAL_TYPE_LABELS = { LUNCH: "Bữa trưa", AFTERNOON: "Bữa xế" };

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

const VERIFY_LABELS = {
  VERIFIED: "Đã kiểm tra (Hợp lệ)",
  MISMATCH: "Dữ liệu không khớp",
  FAILED: "Kiểm tra thất bại",
  NOT_VERIFIED: "Chưa kiểm tra",
};

/**
 * Kết luận toàn vẹn của cả chuỗi.
 * - UNCHECKED: chưa bấm kiểm tra (verify=false), trừ khi có liên kết hash sai.
 * - VERIFIED: có bằng chứng, tất cả đã CONFIRMED và VERIFIED, mọi liên kết khớp.
 * - MISMATCH: có bằng chứng hoặc liên kết hash không khớp.
 * - INCOMPLETE: kiểm tra xong nhưng còn bằng chứng chưa ghi / lỗi kết nối.
 */
export function chainVerdict(chain, checked) {
  const nodes = Array.isArray(chain?.nodes) ? chain.nodes : [];
  const brokenLink = nodes.some((n) =>
    (n.links || []).some((l) => l.status === "MISMATCH"),
  );
  if (brokenLink || nodes.some((n) => n.verificationStatus === "MISMATCH"))
    return "MISMATCH";
  if (!checked) return "UNCHECKED";
  if (
    chain?.intact &&
    nodes.length > 0 &&
    nodes.every(
      (n) =>
        n.transactionStatus === "CONFIRMED" &&
        n.verificationStatus === "VERIFIED",
    )
  )
    return "VERIFIED";
  return "INCOMPLETE";
}

function toRecord(node, label) {
  return {
    id: node.id,
    label,
    verifyStatus: node.verificationStatus,
    verifyLabel: VERIFY_LABELS[node.verificationStatus] || "Chưa kiểm tra",
    verificationResult: node.verificationResult,
    blockchainStatus:
      TX_STATUS_LABELS[node.transactionStatus] || node.transactionStatus,
    recordedTime: formatStepTime(node.recordedAt || node.createdAt),
    dataHash: node.dataHash,
    shortHash: formatShortHash(node.dataHash),
    txHash: node.transactionHash || null,
    shortTxHash: formatShortHash(node.transactionHash || ""),
    blockNumber: node.blockNumber,
    explorerUrl: node.explorerUrl,
    brokenLinks: (node.links || [])
      .filter((l) => l.status === "MISMATCH")
      .map((l) => l.field),
  };
}

const unique = (values) => [...new Set(values.filter(Boolean))];

function buildDeliveryRounds(suppliers, declaredNodes, inspectedNodes) {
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
          .map((n) => toRecord(n, label)),
        inspectionProofs: inspectedNodes
          .filter((n) => n.recordId === delivery.id)
          .map((n) => toRecord(n, label)),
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

  const hasExplicitRound = sorted.some(
    (e) => e.delivery.batchNo === 1 || e.delivery.batchNo === 2,
  );

  const round1 = [];
  const round2 = [];

  if (hasExplicitRound) {
    sorted.forEach((entry) => {
      if (entry.delivery.batchNo === 2) {
        round2.push(entry);
      } else {
        round1.push(entry);
      }
    });
  } else if (sorted.length > 1) {
    const splitAt = Math.ceil(sorted.length / 2);
    sorted.forEach((entry, idx) => {
      if (idx < splitAt) round1.push(entry);
      else round2.push(entry);
    });
  } else if (sorted.length === 1) {
    round1.push(sorted[0]);
  }

  return [
    { roundNumber: 1, title: "Đợt nhập hàng 1", items: round1 },
    { roundNumber: 2, title: "Đợt nhập hàng 2", items: round2 },
  ];
}

/** 5 chặng blockchain của món đang chọn, chung cho mọi lớp của khối. */
export function buildBlockchainSteps(traceData, activeDish) {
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
  const sampled = pick("retained-samples", sampleIds, [
    "SAMPLE_STORED",
    "SAMPLE_DISPOSED",
  ]);
  const distributed = pick("meal-distributions", null);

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
      ? buildDeliveryRounds(suppliers, declared, inspected)
      : [];
  const supplierVehicles = suppliers.map((s) => ({
    id: s.id || s.name,
    name: s.name,
    plates: unique((s.deliveries || []).map((d) => d.vehiclePlate)),
  }));

  return [
    {
      id: "step-1",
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
      records: declared.map((n) => toRecord(n, deliveryLabel(n.recordId))),
    },
    {
      id: "step-2",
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
      records: inspected.map((n) => toRecord(n, deliveryLabel(n.recordId))),
    },
    {
      id: "step-3",
      shortLabel: "Chế biến",
      title: "Bếp hoàn thành chế biến",
      subtitle: dishName,
      badges: [
        batches.length > 0 ? `${batches.length} lô` : "Chưa chế biến",
      ],
      timeStr: formatStepTime(earliest(batches.map((b) => b?.completedAt))),
      iconType: "cooking",
      innerTitle: "Bếp chế biến hoàn thành lô nấu",
      records: cooked.map((n) => toRecord(n, batchLabel(n.recordId))),
    },
    {
      id: "step-4",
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
      records: sampled.map((n) =>
        toRecord(n, sampleLabel(n, n.eventType)),
      ),
    },
    {
      id: "step-5",
      shortLabel: "Phân bổ",
      title: "Phân bổ suất đến các lớp",
      subtitle: `${MEAL_TYPE_LABELS[meal.mealType] || ""} · ${gradeName}`,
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
      records: distributed.map((n) => toRecord(n, "Toàn trường")),
    },
  ];
}
