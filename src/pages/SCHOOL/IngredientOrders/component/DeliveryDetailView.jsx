import React, { useState, useEffect, useMemo } from "react";
import PropTypes from "prop-types";
import IngredientOrderService from "src/services/IngredientOrderService";
import {
  Box,
  Typography,
  Chip,
  Button,
  Divider,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Alert,
  Paper,
  TextField,
  Tooltip,
  CircularProgress,
  IconButton,
} from "@mui/material";
import {
  ArrowLeft,
  ShieldCheck,
  Stethoscope,
  HeartHandshake,
  Utensils,
  CheckCircle2,
  XCircle,
  Clock,
  Truck,
  Users,
  Check,
  Layers,
} from "lucide-react";
import {
  PageTitleBar,
  Section,
  listToolbarStyles,
} from "src/components/ListToolbar";
import styles from "./DeliveryDetailView.module.scss";
import { driverText } from "src/utils/driverText"
import { quantityWithSample, sampleLine, sampleShare } from "src/utils/sampleQuantity"

// Helper format ngày theo chuẩn Việt Nam DD/MM/YYYY
const formatDateVN = (dateInput) => {
  if (!dateInput) return "";
  const str = String(dateInput).trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return str;
};

// Helper format thông tin Phương tiện vận chuyển
const formatVehicle = (vehicle) => {
  if (
    !vehicle ||
    vehicle === "Chưa phân công (Chờ NCC điều xe)" ||
    vehicle === "Chưa có biển số xe" ||
    vehicle === "--" ||
    vehicle.includes("Chờ")
  ) {
    return "Chưa phân công (Chờ NCC điều xe)";
  }
  return vehicle;
};

// Helper format giờ HH:mm
const formatTimeStr = (isoString) => {
  if (!isoString) return "";
  try {
    const d = new Date(isoString);
    if (!isNaN(d.getTime())) {
      const h = String(d.getHours()).padStart(2, "0");
      const m = String(d.getMinutes()).padStart(2, "0");
      return `${h}:${m}`;
    }
  } catch {
    // fallback
  }
  return "";
};

// Helper định dạng định lượng/suất: nếu đơn vị là kg thì quy đổi sang gam (g), tổng vẫn giữ kg
const formatPortionRate = (rate, unit) => {
  if (rate == null || isNaN(rate) || Number(rate) <= 0) return "";
  const u = String(unit || "").toLowerCase().trim();
  if (u === "kg" || u === "kilogram") {
    const grams = Number((Number(rate) * 1000).toFixed(2));
    return `${grams} g`;
  }
  return `${rate} ${unit}`;
};

export default function DeliveryDetailView({
  delivery: propDelivery,
  cookingMode = null,
  onBack,
  onConfirmAttendance,
}) {
  const [internalDelivery, setInternalDelivery] = useState(propDelivery);

  useEffect(() => {
    setInternalDelivery(propDelivery);
  }, [propDelivery]);

  useEffect(() => {
    if (
      internalDelivery?.id &&
      (!internalDelivery.items || internalDelivery.items.length === 0)
    ) {
      let isMounted = true;
      IngredientOrderService.getDeliveryDetail(
        internalDelivery.id,
        internalDelivery,
      ).then((res) => {
        if (isMounted && res && res.items && res.items.length > 0) {
          setInternalDelivery(res);
        }
      });
      return () => {
        isMounted = false;
      };
    }
  }, [internalDelivery?.id, internalDelivery?.items?.length]);

  const delivery = internalDelivery || propDelivery;

  const [attendanceInput, setAttendanceInput] = useState(
    delivery?.actualAttendance || 820,
  );

  useEffect(() => {
    if (delivery?.actualAttendance) {
      setAttendanceInput(delivery.actualAttendance);
    }
  }, [delivery?.actualAttendance]);
  const [updating, setUpdating] = useState(false);
  const [expandedItems, setExpandedItems] = useState({});

  const toggleExpandItem = (idx) => {
    setExpandedItems((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Danh sách các Nhà cung cấp duy nhất tham gia đợt giao này
  const uniqueSuppliers = useMemo(() => {
    const list = [];
    if (Array.isArray(delivery?.items)) {
      delivery.items.forEach((it) => {
        const supName = it.supplierName;
        if (supName && !list.includes(supName)) {
          list.push(supName);
        }
      });
    }
    if (
      list.length === 0 &&
      delivery?.supplierName &&
      !delivery.supplierName.includes("Nhiều NCC")
    ) {
      list.push(delivery.supplierName);
    }
    return list;
  }, [delivery]);

  // Phân nhóm nguyên liệu theo từng Nhà cung cấp để hiển thị chi tiết NCC giao gì
  const itemsBySupplier = useMemo(() => {
    const map = {};
    if (Array.isArray(delivery?.items)) {
      delivery.items.forEach((it) => {
        const supName =
          it.supplierName || delivery?.supplierName || "Nhà cung cấp đối tác";
        if (!map[supName]) {
          map[supName] = [];
        }
        map[supName].push(it);
      });
    }
    return map;
  }, [delivery]);

  // Lấy chính xác tên NCC cho từng dòng nguyên liệu trong bảng chi tiết
  const getItemSupplierName = (item) => {
    // 1. Tên NCC trực tiếp trên dòng nếu là tên hợp lệ (không phải tên chung chung)
    if (
      item?.supplierName &&
      item.supplierName !== "Nhà cung cấp đối tác" &&
      !item.supplierName.includes("Nhiều NCC")
    ) {
      return item.supplierName;
    }

    // 2. Tra cứu trong nhóm nguyên liệu itemsBySupplier của từng NCC
    if (itemsBySupplier) {
      for (const [sName, sItems] of Object.entries(itemsBySupplier)) {
        if (sName && sName !== "Nhà cung cấp đối tác" && !sName.includes("Nhiều NCC")) {
          const matched = sItems.some((si) => {
            if (si.id && item.id && si.id === item.id) return true;
            if (si.ingredientId && item.ingredientId && si.ingredientId === item.ingredientId) return true;
            const n1 = (si.name || si.ingredientName || "").trim().toLowerCase();
            const n2 = (item.name || item.ingredientName || "").trim().toLowerCase();
            return n1 && n2 && n1 === n2;
          });
          if (matched) return sName;
        }
      }
    }

    // 3. Khớp theo supplierId với danh sách xe transportsBySupplier
    if (item?.supplierId && delivery?.transportsBySupplier) {
      for (const [sName, tInfo] of Object.entries(delivery.transportsBySupplier)) {
        if (String(tInfo?.supplierId) === String(item.supplierId) && sName && sName !== "Nhà cung cấp đối tác") {
          return sName;
        }
      }
    }

    // 4. Nếu đơn hàng chỉ có 1 NCC duy nhất
    if (
      Array.isArray(delivery?.suppliers) &&
      delivery.suppliers.length === 1 &&
      delivery.suppliers[0] &&
      delivery.suppliers[0] !== "Nhà cung cấp đối tác"
    ) {
      return delivery.suppliers[0];
    }

    // 5. Nếu tên NCC chính của phiếu là tên cụ thể
    if (
      delivery?.supplierName &&
      !delivery.supplierName.includes("Nhiều NCC") &&
      delivery.supplierName !== "Nhà cung cấp đối tác"
    ) {
      return delivery.supplierName;
    }

    if (item?.Supplier?.name) return item.Supplier.name;
    if (item?.supplier?.name) return item.supplier.name;
    if (delivery?.Supplier?.name) return delivery.Supplier.name;

    return item?.supplierName || delivery?.supplierName || "Nhà cung cấp đối tác";
  };

  // Lấy thông tin phương tiện & QR riêng cho từng Nhà cung cấp (Mỗi NCC 1 ô xe)
  const getSupplierTransportInfo = (sName, idx) => {
    // 1. Kiểm tra nếu có dữ liệu vận chuyển chi tiết của từng NCC trong đơn gộp
    const tMap = delivery.transportsBySupplier || {};
    const norm = String(sName || "").trim().toLowerCase();
    const supInfo =
      tMap[sName] ||
      tMap[norm] ||
      Object.entries(tMap).find(([k]) => {
        const kNorm = String(k).trim().toLowerCase();
        return kNorm === norm || norm.includes(kNorm) || kNorm.includes(norm);
      })?.[1] ||
      (Array.isArray(delivery.transportsList) ? delivery.transportsList[idx] : null);

    if (supInfo) {
      const hasSpecificDispatched =
        supInfo.hasDispatched ||
        Boolean(supInfo.vehicle && !supInfo.vehicle.includes("Chưa phân công")) ||
        supInfo.status === "IN_TRANSIT" ||
        supInfo.status === "ARRIVED" ||
        supInfo.status === "INSPECTING" ||
        supInfo.status === "RECEIVED" ||
        supInfo.status === "APPROVED" ||
        supInfo.status === "COMPLETED";

      return {
        vehicle:
          supInfo.vehicle ||
          (hasSpecificDispatched ? "Xe giao hàng NCC" : "Chưa phân công (Chờ NCC điều xe)"),
        expectedTime: supInfo.expectedTime || "Chờ NCC cập nhật",
        qrCode:
          supInfo.qrCode ||
          `QR-PENDING-${delivery.deliveryNo || "DEL"}-0${idx + 1}`,
        driver: driverText(supInfo.driverName, supInfo.driverPhone),
        note: supInfo.note || "",
        status: supInfo.status || delivery.status || "CREATED",
      };
    }

    const hasDispatched =
      delivery.status === "IN_TRANSIT" ||
      delivery.status === "ARRIVED" ||
      delivery.status === "INSPECTING" ||
      delivery.status === "RECEIVED" ||
      delivery.status === "APPROVED" ||
      delivery.status === "COMPLETED";

    const hasSpecificPlate = Boolean(
      delivery.vehiclePlate &&
      !delivery.vehiclePlate.includes("Chưa") &&
      !delivery.vehiclePlate.includes("Chờ")
    );

    if (!hasDispatched && !hasSpecificPlate) {
      return {
        vehicle: "Chưa phân công (Chờ NCC điều xe)",
        expectedTime: delivery.expectedArrivalAt
          ? `${formatTimeStr(delivery.expectedArrivalAt)} — Ngày ${formatDateVN(delivery.expectedArrivalAt)}`
          : "Chờ NCC cập nhật",
        qrCode: `QR-PENDING-${delivery.deliveryNo || "DEL"}-0${idx + 1}`,
        status: delivery.status || "CREATED",
      };
    }

    return {
      vehicle: delivery.vehiclePlate || "Chưa phân công (Chờ NCC điều xe)",
      driver: driverText(delivery.driverName, delivery.driverPhone),
      expectedTime: delivery.expectedArrivalAt
        ? `${formatTimeStr(delivery.expectedArrivalAt)} — Ngày ${formatDateVN(delivery.expectedArrivalAt)}`
        : delivery.deliveryTime
          ? `${delivery.deliveryTime} — Ngày ${formatDateVN(delivery.deliveryDate)}`
          : "Chờ NCC cập nhật",
      qrCode:
        delivery.deliveryQr ||
        `QR-LOT-${delivery.deliveryNo || "DEL"}-0${idx + 1}`,
      status: delivery.status || "IN_TRANSIT",
    };
  };

  // Render badge trạng thái riêng của từng Nhà cung cấp trong đợt giao đồ tươi
  const renderSupplierStatusBadge = (status) => {
    const raw = String(status || "").toUpperCase();
    if (
      raw === "CREATED" ||
      raw === "PENDING" ||
      raw === "SENT" ||
      raw === "DRAFT"
    ) {
      return (
        <Chip
          icon={<Clock size={13} />}
          label="Chờ NCC xác nhận"
          size="small"
          sx={{
            bgcolor: "#f1f5f9",
            color: "#475569",
            fontWeight: 600,
            fontSize: "0.75rem",
            border: "1px solid #cbd5e1",
          }}
        />
      );
    }

    switch (status) {
      case "CONFIRMED":
      case "ACCEPTED":
      case "IN_PROGRESS":
        return (
          <Chip
            icon={<CheckCircle2 size={13} />}
            label="NCC đã xác nhận"
            size="small"
            sx={{
              bgcolor: "#e0f2fe",
              color: "#0369a1",
              fontWeight: 600,
              fontSize: "0.75rem",
              border: "1px solid #bae6fd",
            }}
          />
        );
      case "IN_TRANSIT":
        return (
          <Chip
            icon={<Truck size={13} />}
            label="NCC đang vận chuyển"
            size="small"
            sx={{
              bgcolor: "#e0f2fe",
              color: "#0284c7",
              fontWeight: 600,
              fontSize: "0.75rem",
              border: "1px solid #b9e6fe",
            }}
          />
        );
      case "ARRIVED":
        return (
          <Chip
            icon={<Clock size={13} />}
            label="Đã đến cổng - Chờ kiểm tra"
            size="small"
            sx={{
              bgcolor: "#fef3c7",
              color: "#b45309",
              fontWeight: 600,
              fontSize: "0.75rem",
              border: "1px solid #fde68a",
            }}
          />
        );
      case "PENDING_APPROVAL":
      case "INSPECTING":
        return (
          <Chip
            icon={<Clock size={13} />}
            label="Đang kiểm tra 4 bên"
            size="small"
            sx={{
              bgcolor: "#fef3c7",
              color: "#b45309",
              fontWeight: 600,
              fontSize: "0.75rem",
              border: "1px solid #fde68a",
            }}
          />
        );
      case "APPROVED":
      case "COMPLETED":
        return (
          <Chip
            icon={<CheckCircle2 size={13} />}
            label="Đã duyệt & Bàn giao bếp"
            size="small"
            sx={{
              bgcolor: "#dcfce7",
              color: "#15803d",
              fontWeight: 600,
              fontSize: "0.75rem",
              border: "1px solid #bbf7d0",
            }}
          />
        );
      case "RECEIVED":
        return (
          <Chip
            icon={<CheckCircle2 size={13} />}
            label="Đã nhận hàng & Vào bếp"
            size="small"
            sx={{
              bgcolor: "#dcfce7",
              color: "#15803d",
              fontWeight: 600,
              fontSize: "0.75rem",
              border: "1px solid #bbf7d0",
            }}
          />
        );
      case "REJECTED":
        return (
          <Chip
            icon={<XCircle size={13} />}
            label="Bị từ chối"
            size="small"
            sx={{
              bgcolor: "#fee2e2",
              color: "#b91c1c",
              fontWeight: 600,
              fontSize: "0.75rem",
              border: "1px solid #fca5a5",
            }}
          />
        );
      case "CANCELLED":
        return (
          <Chip
            label="Đã hủy"
            size="small"
            sx={{
              bgcolor: "#f1f5f9",
              color: "#64748b",
              fontWeight: 600,
              fontSize: "0.75rem",
            }}
          />
        );
      default: {
        const norm = String(status || "").toUpperCase();
        // IN_PROGRESS / ACCEPTED: NCC đã tiếp nhận đơn, phiếu giao chưa xuất
        const displayLabel =
          norm === "IN_PROGRESS" || norm === "ACCEPTED"
            ? "NCC đã xác nhận"
            : norm === "SENT" ||
            norm === "PENDING" ||
            norm === "CREATED" ||
            norm === "DRAFT" ||
            !status
            ? "Chờ NCC xác nhận"
            : norm === "PREPARING"
              ? "NCC đang chuẩn bị"
              : norm === "CANCELLED_MEAL"
                ? "Đã hủy bữa"
                : "Chưa rõ trạng thái";
        return (
          <Chip
            label={displayLabel}
            size="small"
            sx={{
              bgcolor: "#f1f5f9",
              color: "#475569",
              fontWeight: 600,
              fontSize: "0.75rem",
            }}
          />
        );
      }
    }
  };

  const displayNote = useMemo(() => {
    const raw = String(delivery?.note || delivery?.menuName || "").trim();
    const cleaned = raw
      .replace(/^Lịch hẹn giao:[^.\n]*?(\.|\n|$)\s*/i, "")
      .trim();
    return cleaned || "Không có ghi chú thêm";
  }, [delivery?.note, delivery?.menuName]);

  if (!delivery) return null;

  const isBatch1 = delivery.batchType === "BATCH_1";
  const isBatch2 = delivery.batchType === "BATCH_2";
  const isWaitingAttendance = delivery.status === "WAITING_ATTENDANCE";
  const approvals = delivery.approvals || {};
  const isCancelled =
    delivery.status === "CANCELLED" || Boolean(delivery.cancellationNotice);
  const isRedeliver =
    delivery.status === "REJECTED" &&
    !isCancelled &&
    (delivery.redeliveryRequiredCount === null ||
      delivery.redeliveryRequiredCount === undefined ||
      delivery.redeliveryRequiredCount <= 2);

  const maxPortions = Number(delivery.maxPortions) || 0;
  const batch1Portions =
    Number(delivery.batch1Portions) || Math.floor(maxPortions / 2);
  const remainingNeeded = Math.max(0, attendanceInput - batch1Portions);
  const savedPortions = Math.max(0, maxPortions - attendanceInput);

  const handleConfirm = async () => {
    if (!onConfirmAttendance) return;
    setUpdating(true);
    try {
      await onConfirmAttendance(delivery.id, Number(attendanceInput));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <Box className={styles.container}>
      {/* 1. Tiêu đề: mã phiếu + thông tin đợt (một dòng chữ), nút kế hoạch mẻ bên phải */}
      <Box>
        <PageTitleBar
          before={
            <Tooltip title="Quay lại danh sách">
              <IconButton onClick={onBack} aria-label="Quay lại danh sách">
                <ArrowLeft size={20} />
              </IconButton>
            </Tooltip>
          }
          icon={<Truck size={20} />}
          title={
            delivery.deliveryNo
              ? `Chi tiết phiếu nhập hàng · ${delivery.deliveryNo}`
              : "Chi tiết phiếu nhập hàng"
          }
          actions={
            <>
            </>
          }
        />
        <Box className={styles.metaLine}>
          <span className={isBatch1 ? styles.batch1Tag : styles.batch2Tag}>
            {isBatch1 ? "Đợt 1" : "Đợt 2"}
          </span>
          {delivery.deliveryDate && (
            <span>
              Ngày giao <strong>{formatDateVN(delivery.deliveryDate)}</strong>
            </span>
          )}
          {delivery.targetScope && (
            <span>
              Áp dụng <strong>{delivery.targetScope}</strong>
            </span>
          )}
          {Array.isArray(delivery.menusSummary) &&
            delivery.menusSummary.length > 1 && (
              <span>
                {delivery.menusSummary
                  .map(
                    (ms) =>
                      `${ms.targetScope || ms.name}: ${ms.batch1Portions || Math.floor((ms.maxPortions || 400) / 2)}/${ms.maxPortions || 400} suất`,
                  )
                  .join(" · ")}
              </span>
            )}
        </Box>
      </Box>

      {/* 2. Cảnh báo Từ chối / Hủy đơn theo quy tắc nghiệm thu */}
      {isCancelled && (
        <Alert severity="error" className={styles.rejectAlert}>
          <Typography variant="subtitle2" className={styles.rejectTitle}>
            ĐƠN HÀNG ĐÃ BỊ HỦY TOÀN BỘ ({rejectCount} BÊN TỪ CHỐI):
          </Typography>
          <Typography variant="body2">
            {delivery.rejectionReason ||
              "Theo quy chế nghiệm thu, từ 2 bên từ chối trở lên thì hủy toàn bộ đơn hàng. Đợt 1 đã bị hủy nên không thể triển khai Đợt 2."}
          </Typography>
        </Alert>
      )}

      {isRedeliver && (
        <Alert severity="warning" className={styles.redeliverAlert}>
          <Typography variant="subtitle2" className={styles.rejectTitle}>
            YÊU CẦU NCC GIAO LẠI LÔ HÀNG KHÁC (1 BÊN TỪ CHỐI):
          </Typography>
          <Typography variant="body2">
            {delivery.rejectionReason ||
              "Có 1 bên không đồng thuận nhận hàng. NCC phải thu hồi lô này và chuyển xe khác đạt chuẩn trước giờ chế biến."}
          </Typography>
        </Alert>
      )}

      {/* 3. KHỐI CHỐT SĨ SỐ ĐỢT 2 (Dành cho phiếu Đợt 2) */}
      {isBatch2 && isWaitingAttendance && (
        <Paper className={styles.attendanceCard} elevation={0}>
          <Box className={styles.attendanceHeader}>
            <Users size={22} className={styles.attendanceIcon} />
            <Box>
              <Typography
                variant="subtitle1"
                className={styles.attendanceTitle}
              >
                Điểm Danh & Chốt Sĩ Số Đợt 2 Từ GVCN
              </Typography>
              <Typography variant="body2" className={styles.attendanceSubtitle}>
                Dựa trên sĩ số điểm danh học sinh sáng nay do GVCN báo lên, hệ
                thống sẽ tính lại số suất ăn Đợt 2 cần giao để sát thực tế nhất,
                tránh lãng phí thức ăn.
              </Typography>
            </Box>
          </Box>

          <Divider className={styles.attendanceDivider} />

          <Box className={styles.attendanceBody}>
            <Box className={styles.attendanceCompareGrid}>
              <Box className={styles.compareItem}>
                <Typography variant="caption" className={styles.compareLabel}>
                  Sĩ số tối đa (dự kiến):
                </Typography>
                <Typography variant="h6" className={styles.compareValue}>
                  {maxPortions} suất
                </Typography>
              </Box>

              <Box className={styles.compareItem}>
                <Typography variant="caption" className={styles.compareLabel}>
                  Đợt 1 đã nhận (≈50%):
                </Typography>
                <Typography variant="h6" className={styles.compareValuePrimary}>
                  {batch1Portions} suất
                </Typography>
              </Box>
            </Box>

            <Box className={styles.attendanceActionBox}>
              <TextField
                label="Sĩ số thực tế GVCN báo sáng nay"
                type="number"
                size="small"
                value={attendanceInput}
                onChange={(e) =>
                  setAttendanceInput(
                    Math.max(batch1Portions, Number(e.target.value)),
                  )
                }
                helperText={`Tối thiểu phải bằng số suất Đợt 1 (${batch1Portions} suất) đã nhận.`}
                className={styles.attendanceInputField}
              />

              <Box className={styles.calcResultBox}>
                <Typography variant="body2" className={styles.calcResultText}>
                  Số suất Đợt 2 cần bổ sung:{" "}
                  <strong>{remainingNeeded} suất</strong>
                </Typography>
                {savedPortions > 0 && (
                  <Chip
                    icon={<Check size={14} />}
                    label={`Tiết kiệm được ${savedPortions} suất ăn so với dự kiến`}
                    size="small"
                    className={styles.savedChip}
                  />
                )}
              </Box>

              <Button
                variant="contained"
                onClick={handleConfirm}
                disabled={updating}
                className={styles.confirmAttendanceBtn}
                startIcon={
                  updating ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : null
                }
              >
                {updating
                  ? "Đang cập nhật..."
                  : "Chốt số lượng & Báo NCC giao Đợt 2"}
              </Button>
            </Box>
          </Box>
        </Paper>
      )}

      {Boolean(
        isBatch2 &&
        !isWaitingAttendance &&
        Number(delivery.actualAttendance) > 0,
      ) && (
          <Alert
            severity="success"
            icon={<CheckCircle2 size={18} />}
            className={styles.confirmedAlert}
          >
            GVCN đã chốt sĩ số sáng:{" "}
            <strong>
              {delivery.actualAttendance} / {delivery.maxPortions} học sinh
            </strong>
            . Đợt 2 đã giao bù <strong>{delivery.plannedPortions} suất</strong>{" "}
            (Tiết kiệm {delivery.maxPortions - delivery.actualAttendance} suất ăn
            so với định mức tối đa).
          </Alert>
        )}

      {/* 4. Vận chuyển: mỗi NCC một dòng */}
      <Section title="Vận chuyển">
        <Box className={listToolbarStyles.tableWrap}>
          <Table size="small" className={styles.cleanTable}>
            <TableHead>
              <TableRow>
                <TableCell>Nhà cung cấp</TableCell>
                <TableCell>Trạng thái</TableCell>
                <TableCell>Phương tiện · Tài xế</TableCell>
                <TableCell>Dự kiến đến</TableCell>
                <TableCell>Ghi chú</TableCell>
                <TableCell align="right">Mặt hàng</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {Object.entries(itemsBySupplier).map(([sName, sItems], idx) => {
                const transport = getSupplierTransportInfo(sName, idx);
                const vehicle = formatVehicle(transport.vehicle);
                const unassigned = vehicle === "Chưa phân công (Chờ NCC điều xe)";
                return (
                  <TableRow key={sName}>
                    <TableCell className={styles.strongCell}>{sName}</TableCell>
                    <TableCell>{renderSupplierStatusBadge(transport.status)}</TableCell>
                    <TableCell className={unassigned ? styles.mutedCell : ""}>
                      {unassigned ? "Chờ NCC điều xe" : vehicle}
                      {!unassigned && transport.driver && (
                        <div className={styles.mutedCell}>Tài xế: {transport.driver}</div>
                      )}
                    </TableCell>
                    <TableCell>{transport.expectedTime}</TableCell>
                    <TableCell className={styles.mutedCell}>
                      {unassigned ? "—" : transport.note || displayNote || "—"}
                    </TableCell>
                    <TableCell align="right">{sItems.length}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      </Section>

      {/* 6. BẢNG CHI TIẾT NGUYÊN LIỆU ĐỢT GIAO */}
      <Section title={`Mặt hàng (${delivery.items?.length || 0})`}>
        <Box className={listToolbarStyles.tableWrap}>
          <Table size="small" className={`${styles.cleanTable} ${styles.itemsGrid}`}>
            <colgroup>
              <col style={{ width: "30%" }} />
              <col style={{ width: "26%" }} />
              <col style={{ width: "22%" }} />
              <col style={{ width: "22%" }} />
            </colgroup>
            <TableHead>
              <TableRow>
                <TableCell>Nguyên liệu</TableCell>
                <TableCell>Nhà cung cấp</TableCell>
                <TableCell align="right">Số lượng đặt</TableCell>
                <TableCell>Cảm quan &amp; ATTP</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {delivery.items?.map((item, idx) => {
                const isDiscrete = [
                  "quả",
                  "trứng",
                  "hộp",
                  "gói",
                  "chai",
                  "can",
                  "lon",
                  "hũ",
                  "cái",
                  "củ",
                  "bắp",
                  "ổ",
                  "bó",
                  "túi",
                  "con",
                  "miếng",
                  "lát",
                ].includes(
                  String(item.unit || "")
                    .toLowerCase()
                    .trim(),
                );
                const isExtraItem =
                  item.isExtraItem === true || item.isExtra === true;
                const hasExtraQty =
                  typeof item.extraQty === "number" && item.extraQty > 0;
                const portionRate =
                  !isExtraItem &&
                    typeof item.qtyPerPortion === "number" &&
                    item.qtyPerPortion > 0
                    ? item.qtyPerPortion
                    : !isExtraItem
                      ? Number(
                        (
                          (item.orderedQty || 0) /
                          (delivery.plannedPortions || batch1Portions || 1)
                        ).toFixed(4),
                      )
                      : 0;

                const rawNeeded = portionRate * remainingNeeded;
                const displayedOrderedQty =
                  isWaitingAttendance && !isExtraItem
                    ? isDiscrete
                      ? Math.ceil(rawNeeded + (item.extraQty || 0))
                      : Number((rawNeeded + (item.extraQty || 0)).toFixed(2))
                    : isDiscrete && typeof item.orderedQty === "number"
                      ? Math.ceil(item.orderedQty)
                      : item.orderedQty;

                const isMulti = Boolean(
                  item.breakdown && item.breakdown.length > 1,
                );
                const isExpanded = Boolean(expandedItems[idx]);

                return (
                  <React.Fragment key={idx}>
                    <TableRow hover>
                      <TableCell>
                        <Box
                          sx={{ display: "flex", alignItems: "center", gap: 1 }}
                        >
                          <span className={styles.strongCell}>{item.ingredientName}</span>
                          {isMulti && (
                            <Tooltip
                              title="Nguyên liệu dùng chung cho nhiều thực đơn - Bấm để xem phân rã chi tiết"
                              arrow
                            >
                              <Chip
                                icon={<Layers size={12} />}
                                label={`${item.breakdown.length} thực đơn`}
                                size="small"
                                onClick={() => toggleExpandItem(idx)}
                                sx={{
                                  cursor: "pointer",
                                  bgcolor: "#eff6ff",
                                  color: "#1d4ed8",
                                  fontWeight: 700,
                                  fontSize: "0.7rem",
                                  height: 22,
                                  border: "1px solid #bfdbfe",
                                  "&:hover": { bgcolor: "#dbeafe" },
                                }}
                              />
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>
                        {getItemSupplierName(item)}
                      </TableCell>
                      <TableCell align="right">
                        {/* Số lượng đặt đã gồm phần lưu mẫu; dòng nhỏ bên dưới cho biết bao nhiêu dành cho lưu mẫu */}
                        <span className={styles.qtyCell}>
                          {quantityWithSample(displayedOrderedQty, item.sampleTopUpQuantity)}{" "}
                          <span className={styles.mutedCell}>{item.unit}</span>
                        </span>
                        {(item.carryOverQuantity > 0 ||
                          sampleShare(item.sampleTopUpQuantity, item.sampleCompensationQuantity) > 0) && (
                          <Typography
                            variant="caption"
                            sx={{ display: "block", color: "#64748b" }}
                          >
                            {[
                              item.carryOverQuantity > 0
                                ? `gồm bù làm tròn Đợt 1 ${item.carryOverQuantity} ${item.unit}`
                                : null,
                              sampleLine(
                                sampleShare(item.sampleTopUpQuantity, item.sampleCompensationQuantity),
                                item.unit,
                              ) || null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </Typography>
                        )}
                        {isMulti && (
                          <Button
                            size="small"
                            variant="text"
                            onClick={() => toggleExpandItem(idx)}
                            sx={{
                              fontSize: "0.6875rem",
                              p: 0,
                              minWidth: 0,
                              textTransform: "none",
                              color: "#2563eb",
                              display: "block",
                              ml: "auto",
                            }}
                          >
                            {isExpanded ? "Thu gọn ▲" : "Xem thêm ▼"}
                          </Button>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className={styles.statusLine}>
                          <span
                            className={`${styles.statusDot} ${
                              item.status === "ACCEPTED"
                                ? styles.dotOk
                                : item.status === "REJECTED"
                                  ? styles.dotBad
                                  : styles.dotWait
                            }`}
                            aria-hidden="true"
                          />
                          {item.status === "ACCEPTED"
                            ? "Đạt"
                            : item.status === "REJECTED"
                              ? "Không đạt"
                              : "Đang kiểm tra"}
                        </span>
                      </TableCell>
                    </TableRow>

                    {/* Dòng mở rộng chi tiết phân rã cho nguyên liệu đa thực đơn */}
                    {isExpanded && isMulti && (
                      <TableRow sx={{ bgcolor: "#f8fafc" }}>
                        <TableCell
                          colSpan={4}
                          sx={{
                            py: 1.25,
                            px: 3,
                            borderBottom: "1px solid #e2e8f0",
                          }}
                        >
                          <Box
                            sx={{
                              p: 1.5,
                              bgcolor: "#ffffff",
                              borderRadius: 1.5,
                              border: "1px solid #e2e8f0",
                            }}
                          >
                            <Typography
                              variant="caption"
                              sx={{
                                fontWeight: 700,
                                color: "#1e293b",
                                display: "flex",
                                alignItems: "center",
                                gap: 0.75,
                                mb: 1,
                              }}
                            >
                              <Layers size={14} color="#2563eb" /> Chi tiết định
                              lượng &amp; số lượng theo từng thực đơn / khối
                              lớp:
                            </Typography>
                            <Box
                              sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}
                            >
                              {item.breakdown.map((b, bIdx) => (
                                <Box
                                  key={bIdx}
                                  sx={{
                                    bgcolor: "#f8fafc",
                                    p: 1,
                                    px: 1.5,
                                    borderRadius: 1.25,
                                    border: "1px solid #e2e8f0",
                                    minWidth: 200,
                                  }}
                                >
                                  <Typography
                                    variant="body2"
                                    sx={{
                                      fontWeight: 700,
                                      color: "#0f172a",
                                      fontSize: "0.8rem",
                                    }}
                                  >
                                    {b.targetScope || b.menuName}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    sx={{ display: "block", mt: 0.25 }}
                                  >
                                    {b.portions} suất ×{" "}
                                    {formatPortionRate(
                                      b.qtyPerPortion,
                                      b.unit || item.unit,
                                    )}
                                    /suất
                                  </Typography>
                                  <Typography
                                    variant="body2"
                                    sx={{
                                      fontWeight: 700,
                                      color: "#2563eb",
                                      mt: 0.5,
                                    }}
                                  >
                                    = {b.calculatedQty} {b.unit || item.unit}
                                  </Typography>
                                </Box>
                              ))}
                            </Box>
                          </Box>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      </Section>
    </Box>
  );
}

DeliveryDetailView.propTypes = {
  delivery: PropTypes.object.isRequired,
  cookingMode: PropTypes.string,
  onBack: PropTypes.func.isRequired,
  onConfirmAttendance: PropTypes.func,
};
