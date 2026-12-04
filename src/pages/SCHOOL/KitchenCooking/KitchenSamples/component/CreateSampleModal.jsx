import React, { useState, useMemo, useEffect, useRef } from "react";
import { Alert, Button, Typography } from "@mui/material";
import { NO_DATA_TEXT } from "src/constants/ui";
import useMeasurementUnits from "src/hooks/useMeasurementUnits";
import useSchoolMeals from "src/hooks/useSchoolMeals";
import { mealLabel } from "src/utils/schoolMeals";
import PhotoPicker from "src/components/PhotoPicker";
import PropTypes from "prop-types";
import { minimumSampleQuantity, sampleQuantityError, sampleUnitOptions, selectedSampleUnit } from "src/utils/sampleRules";
import StorageUnitField, { storageUnitBlockReason, storageCompartmentBlockReason } from "./StorageUnitField";
import {
  X,
  FlaskConical,
  Clock,
  Calendar,
  AlertCircle,
  ShieldCheck,
  Check,
  ChevronDown,
} from "lucide-react";
import styles from "./CreateSampleModal.module.scss";

export default function CreateSampleModal({
  open = false,
  availableBatches = [],
  dateLabel = "",
  onClose,
  onSubmit,
  submitting = false,
}) {
  // 1. State form
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const { meals } = useSchoolMeals();
  const unitCatalog = useMeasurementUnits();
  const [selectedDishId, setSelectedDishId] = useState("");
  const [sampledAt, setSampledAt] = useState(() => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [quantity, setQuantity] = useState("150");
  const [unit, setUnit] = useState("g");
  const [storageUnitId, setStorageUnitId] = useState("");
  const [storagePosition, setStoragePosition] = useState("");
  const [storageUnits, setStorageUnits] = useState([]);
  const [errorMsg, setErrorMsg] = useState("");
  const errorRef = useRef(null);
  useEffect(() => {
    if (errorMsg) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [errorMsg]);
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    if (open) {
      setPhoto(null);
      setStoragePosition("");
    }
  }, [open]);

  // Tự động chọn mẻ đầu tiên khi mở modal
  useEffect(() => {
    if (open && availableBatches.length > 0 && !selectedBatchId) {
      setSelectedBatchId(availableBatches[0].id);
      if (availableBatches[0].defaultQuantity) {
        setQuantity(availableBatches[0].defaultQuantity);
      }
      if (availableBatches[0].defaultUnit) {
        setUnit(availableBatches[0].defaultUnit);
      }
    }
  }, [open, availableBatches, selectedBatchId]);

  // Lấy thông tin mẻ đang chọn
  const activeBatch = useMemo(() => {
    return (
      availableBatches.find((b) => b.id === selectedBatchId) ||
      availableBatches[0] ||
      null
    );
  }, [availableBatches, selectedBatchId]);

  const sampledDishIds = useMemo(() => {
    return new Set(
      (activeBatch?.retainedFoodSamples || [])
        .map((s) => s.dishId)
        .filter(Boolean),
    );
  }, [activeBatch]);

  const selectedDish = useMemo(() => {
    const dishes = activeBatch?.dishes || [];
    return dishes.find((d) => d.dishId === selectedDishId) || dishes[0] || null;
  }, [activeBatch, selectedDishId]);

  const hasPlannedSample =
    selectedDish?.sampleQuantity != null && selectedDish?.sampleUnit != null;
  const plannedQuantity = hasPlannedSample ? String(selectedDish.sampleQuantity) : quantity;
  const catalogReady = !unitCatalog.loading && !unitCatalog.error;
  const options = catalogReady ? sampleUnitOptions(unitCatalog.units) : [];
  const manualUnit = selectedSampleUnit(options, unit);
  const plannedUnit = hasPlannedSample ? selectedDish.sampleUnit : manualUnit?.symbol ?? "";

  // Khi activeBatch thay đổi, tự động chọn món ăn hợp lệ
  useEffect(() => {
    if (activeBatch?.dishes && activeBatch.dishes.length > 0) {
      const pending = activeBatch.dishes.find(
        (d) => !sampledDishIds.has(d.dishId),
      );
      setSelectedDishId(
        pending ? pending.dishId : activeBatch.dishes[0].dishId,
      );
    } else {
      setSelectedDishId("");
    }
  }, [activeBatch, sampledDishIds]);

  // Khi người dùng đổi mẻ
  const handleBatchSelectChange = (batchId) => {
    setSelectedBatchId(batchId);
    const found = availableBatches.find((b) => b.id === batchId);
    if (found) {
      if (found.defaultQuantity) setQuantity(found.defaultQuantity);
      setUnit(found.defaultUnit || "g");
    }
  };

  // 2. Tính toán preview 24 giờ
  const previewInfo = useMemo(() => {
    try {
      const start = new Date(sampledAt);
      if (isNaN(start.getTime())) return null;
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

      const pad = (n) => String(n).padStart(2, "0");
      const startStr = `${pad(start.getHours())}:${pad(start.getMinutes())} ngày ${pad(start.getDate())}/${pad(start.getMonth() + 1)}/${start.getFullYear()}`;
      const endStr = `${pad(end.getHours())}:${pad(end.getMinutes())} ngày ${pad(end.getDate())}/${pad(end.getMonth() + 1)}/${end.getFullYear()}`;

      return {
        startStr,
        endStr,
      };
    } catch {
      return null;
    }
  }, [sampledAt]);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!photo) { setErrorMsg("Cần chụp hoặc tải ảnh mẫu lưu trước khi xác nhận."); return; }
    if (!selectedBatchId) {
      setErrorMsg("Vui lòng chọn lô chế biến cần lưu mẫu.");
      return;
    }
    if (activeBatch?.dishes?.length > 1 && !selectedDishId) {
      setErrorMsg("Vui lòng chọn món ăn cần lưu mẫu trong mẻ này.");
      return;
    }

    if (!hasPlannedSample) {
      const quantityError = sampleQuantityError(quantity, plannedUnit, manualUnit?.group);
      if (quantityError) {
        setErrorMsg(quantityError);
        return;
      }
    }
    const selectedStorageUnit = storageUnits.find((item) => item.id === storageUnitId);
    const storageError = storageUnitBlockReason(selectedStorageUnit) || storageCompartmentBlockReason(selectedStorageUnit, storagePosition);
    if (storageError) {
      setErrorMsg(storageError);
      return;
    }

    setErrorMsg("");
    onSubmit({
      cookingBatchId: selectedBatchId,
      batchData: activeBatch,
      dishId: selectedDishId || undefined,
      sampledAt: new Date(sampledAt).toISOString(),
      ...(hasPlannedSample
        ? {}
        : { quantity: String(Number(quantity)), unit: plannedUnit }),
      storageUnitId,
      storageLocation: storagePosition,
      photo,
    });
  };

  return (
    <div
      className={styles.overlay}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerTitleWrap}>
            <div className={styles.iconCircle}>
              <FlaskConical size={20} />
            </div>
            <div>
              <h2 className={styles.title}>Ghi nhận mẫu thức ăn lưu 24h</h2>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Đóng"
            disabled={submitting}
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className={styles.form}>
          <PhotoPicker value={photo} onChange={setPhoto} disabled={submitting} />

          {/* Phần A: Chọn CookingBatch */}
          <div className={styles.section}>
            <label className={styles.fieldLabel} htmlFor="batch-select">
              Chọn lô chế biến cần lưu mẫu{" "}
              <span className={styles.required}>*</span>
            </label>

            {availableBatches.length > 0 ? (
              <div className={styles.selectWrap}>
                <select
                  id="batch-select"
                  className={styles.selectInput}
                  value={selectedBatchId}
                  onChange={(e) => handleBatchSelectChange(e.target.value)}
                  disabled={submitting}
                >
                  {availableBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.dishName}
                      {b.batchNumber ? ` (Lô ${b.batchNumber})` : ""} —{" "}
                      {mealLabel(b.mealType, meals, b.mealName || b.mealLabel) || "—"}{" "}
                      {b.portions
                        ? `• ${Number(b.portions).toLocaleString("vi-VN")} suất`
                        : ""}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} className={styles.selectChevron} />
              </div>
            ) : (
              <div className={styles.noBatchWarning}>
                <AlertCircle size={16} />
                <span>
                  Chưa có lô nào đã nấu xong cần lưu mẫu
                  {dateLabel ? ` trong ngày ${dateLabel}` : ""}. Mẫu chỉ lưu được
                  sau khi lô được ghi nhận "Nấu xong" ở Tiến độ chế biến.
                </span>
              </div>
            )}

            {/* Chi tiết lô được chọn */}
            {activeBatch && (
              <div className={styles.batchSummaryBox}>
                <div className={styles.batchSummaryRow}>
                  <span className={styles.summaryLabel}>Món ăn:</span>
                  <span className={styles.summaryValueBold}>
                    {activeBatch.dishName}
                  </span>
                </div>
                <div className={styles.batchSummaryRow}>
                  <span className={styles.summaryLabel}>Mã mẻ:</span>
                  <span className={styles.summaryValueMono}>
                    {activeBatch.batchCode || activeBatch.id}
                  </span>
                </div>
                <div className={styles.batchSummaryRow}>
                  <span className={styles.summaryLabel}>Bữa ăn & Số suất:</span>
                  <span className={styles.summaryValue}>
                    {mealLabel(
                      activeBatch.mealType,
                      meals,
                      activeBatch.mealName || activeBatch.mealLabel,
                    ) || "—"}
                    {activeBatch.portions
                      ? ` • ${Number(activeBatch.portions).toLocaleString("vi-VN")} suất ăn`
                      : ""}
                  </span>
                </div>
              </div>
            )}

            {/* Chọn món ăn cụ thể nếu mẻ có nhiều món */}
            {activeBatch &&
              activeBatch.dishes &&
              activeBatch.dishes.length > 1 && (
                <div style={{ marginTop: 14 }}>
                  <label className={styles.fieldLabel} htmlFor="dish-select">
                    Chọn món ăn cần lưu mẫu trong mẻ này{" "}
                    <span className={styles.required}>*</span>
                  </label>
                  <div className={styles.selectWrap}>
                    <select
                      id="dish-select"
                      className={styles.selectInput}
                      value={selectedDishId}
                      onChange={(e) => setSelectedDishId(e.target.value)}
                      disabled={submitting}
                    >
                      {activeBatch.dishes.map((dish) => {
                        const isSampled = sampledDishIds.has(dish.dishId);
                        return (
                          <option key={dish.dishId} value={dish.dishId}>
                            {dish.name}{" "}
                            {isSampled ? "✓ (Đã lưu mẫu)" : "• (Chưa lưu)"}
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown size={16} className={styles.selectChevron} />
                  </div>
                  <span
                    className={styles.fieldHint}
                    style={{ marginTop: 4, display: "block" }}
                  >
                    Mẻ chế biến gồm nhiều món, vui lòng chọn từng món để niêm
                    phong lưu mẫu.
                  </span>
                </div>
              )}
          </div>

          {/* Phần B: Thông tin mẫu lưu */}
          <div className={styles.section}>
            <div className={styles.formGrid}>
              {/* 1. Thời điểm lấy mẫu */}
              <div className={styles.formGroupFull}>
                <label className={styles.fieldLabel} htmlFor="sample-datetime">
                  Thời điểm lấy mẫu <span className={styles.required}>*</span>
                </label>
                <input
                  id="sample-datetime"
                  type="datetime-local"
                  className={styles.textInput}
                  value={sampledAt}
                  onChange={(e) => setSampledAt(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              {/* 2. Lượng mẫu */}
              <div className={styles.formGroupFull}>
                <label className={styles.fieldLabel} htmlFor="sample-qty">
                  Lượng mẫu lưu
                </label>
                <div className={styles.inputWithUnit}>
                  <input
                    id="sample-qty"
                    type="number"
                    min={hasPlannedSample ? undefined : minimumSampleQuantity(plannedUnit)}
                    step="0.001"
                    inputMode="decimal"
                    placeholder="150"
                    className={styles.textInput}
                    value={plannedQuantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    disabled={submitting || hasPlannedSample}
                    readOnly={hasPlannedSample}
                  />
                  <select
                    aria-label="Đơn vị mẫu lưu"
                    className={styles.unitSelect}
                    value={plannedUnit}
                    onChange={(e) => setUnit(e.target.value)}
                    disabled={submitting || hasPlannedSample || !options.length}
                  >
                    {hasPlannedSample ? (
                      <option value={plannedUnit}>{plannedUnit}</option>
                    ) : (
                      <>
                        <option value="" disabled>Chọn đơn vị</option>
                        {options.map(option => (
                          <option key={option.id} value={option.symbol}>
                            {option.symbol}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>
                {hasPlannedSample && (
                  <Typography variant="caption" color="text.secondary">
                    Lượng mẫu ấn định theo kế hoạch: {plannedQuantity} {plannedUnit}
                  </Typography>
                )}
                {!hasPlannedSample && unitCatalog.loading && (
                  <Typography variant="caption" color="text.secondary" role="status">
                    Đang tải danh mục đơn vị…
                  </Typography>
                )}
                {!hasPlannedSample && unitCatalog.error && (
                  <Alert severity="error" action={<Button onClick={unitCatalog.retry}>Thử lại</Button>}>
                    {unitCatalog.error}
                  </Alert>
                )}
                {!hasPlannedSample && catalogReady && !options.length && (
                  <Typography variant="caption" color="text.secondary">{NO_DATA_TEXT}</Typography>
                )}
              </div>
              {/* 3. Tủ lưu mẫu (bắt buộc) và ngăn trong tủ */}
              <StorageUnitField
                styles={styles}
                unitId={storageUnitId}
                onUnitChange={setStorageUnitId}
                position={storagePosition}
                onPositionChange={setStoragePosition}
                disabled={submitting}
                onUnitsLoaded={setStorageUnits}
              />
            </div>
          </div>

          {/* Phần C: Preview mốc thời gian lưu 24h */}
          {previewInfo && (
            <div className={styles.previewBox}>
              <div className={styles.previewHeader}>
                <Clock size={16} className={styles.previewIcon} />
                <span className={styles.previewTitle}>
                  Quy chuẩn chu kỳ lưu 24 giờ Bộ Y Tế
                </span>
              </div>
              <div className={styles.previewTimeline}>
                <div className={styles.timelineItem}>
                  <span className={styles.timelineDotStart} />
                  <div className={styles.timelineContent}>
                    <span className={styles.timelineLabel}>
                      Thời điểm lấy mẫu:
                    </span>
                    <span className={styles.timelineTime}>
                      {previewInfo.startStr}
                    </span>
                  </div>
                </div>
                <div className={styles.timelineItem}>
                  <span className={styles.timelineDotEnd} />
                  <div className={styles.timelineContent}>
                    <span className={styles.timelineLabel}>
                      Mốc đủ 24 giờ dự kiến:
                    </span>
                    <span className={styles.timelineTimeEnd}>
                      {previewInfo.endStr}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <div ref={errorRef} className={styles.alertError} role="alert">
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}
          {/* Actions */}
          <div className={styles.footer}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
              disabled={submitting}
            >
              Hủy
            </button>
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={submitting || !selectedBatchId || (!hasPlannedSample && !options.length)}
            >
              <Check size={16} />
              <span>
                {submitting ? "Đang ghi nhận..." : "Lưu mẫu niêm phong"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

CreateSampleModal.propTypes = {
  dateLabel: PropTypes.string,
  open: PropTypes.bool.isRequired,
  availableBatches: PropTypes.arrayOf(PropTypes.object),
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  submitting: PropTypes.bool,
};
