import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import {
  ArrowUp,
  Truck,
  ClipboardCheck,
  CookingPot,
  FlaskConical,
  UtensilsCrossed,
  ChevronDown,
  ChevronRight,
  Package,
} from "lucide-react";
import DeliveryRoundModal, { FingerprintValue } from "./DeliveryRoundModal";
import TraceabilityEvidencePhoto, {
  PhotoThumb,
} from "./TraceabilityEvidencePhoto";
import styles from "./TraceabilityBlockchainCard.module.scss";

const STEP_ICONS = {
  truck: Truck,
  check: ClipboardCheck,
  cooking: CookingPot,
  sample: FlaskConical,
  distribution: UtensilsCrossed,
};

export default function TraceabilityBlockchainCard({ steps, onNotify }) {
  const [expandedMap, setExpandedMap] = useState({});
  const [selectedRound, setSelectedRound] = useState(null);
  const [zoomPhoto, setZoomPhoto] = useState(null);
  const [highlightedStepId, setHighlightedStepId] = useState(null);
  const [showBackToStepper, setShowBackToStepper] = useState(false);

  const stepperRef = useRef(null);
  const stepRowRefs = useRef({});
  const highlightTimerRef = useRef(null);

  useEffect(() => {
    const findScrollParent = (el) => {
      let node = el?.parentElement;
      while (
        node &&
        node !== document.body &&
        node !== document.documentElement
      ) {
        const overflowY = window.getComputedStyle(node).overflowY;
        if (/(auto|scroll)/.test(overflowY)) return node;
        node = node.parentElement;
      }
      return null;
    };

    const checkStepperVisibility = () => {
      const el = stepperRef.current;
      if (!el) return;
      const scrollParent = findScrollParent(el);
      const scrollTop = Math.max(
        window.scrollY || window.pageYOffset || 0,
        scrollParent ? scrollParent.scrollTop : 0,
      );
      const rect = el.getBoundingClientRect();
      // Hiện nút mũi tên ngay khi người dùng bắt đầu lướt xuống
      setShowBackToStepper(scrollTop > 40 || rect.top < 110);
    };

    checkStepperVisibility();
    window.addEventListener("scroll", checkStepperVisibility, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", checkStepperVisibility);
    return () => {
      window.removeEventListener("scroll", checkStepperVisibility, {
        capture: true,
      });
      window.removeEventListener("resize", checkStepperVisibility);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, [steps]);

  if (!Array.isArray(steps) || steps.length === 0) return null;

  const toggleExpand = (stepId) =>
    setExpandedMap((prev) => ({ ...prev, [stepId]: !prev[stepId] }));

  const scrollToStep = (stepId) => {
    const target = stepRowRefs.current[stepId];
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedStepId(stepId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedStepId(null);
    }, 1500);
  };

  const scrollToStepper = () => {
    stepperRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className={styles.blockchainContainer}>
      <div ref={stepperRef} className={styles.stepperWrapper}>
        <div className={styles.stepperConnector} />
        {steps.map((step) => {
          const IconComp = STEP_ICONS[step.iconType] || Truck;
          return (
            <button
              key={step.id}
              type="button"
              className={styles.stepItem}
              onClick={() => scrollToStep(step.id)}
              title={`Đi tới chặng ${step.shortLabel}`}
            >
              <div className={styles.stepIconCircle}>
                <IconComp size={20} />
              </div>
              <span className={styles.stepTitle}>{step.shortLabel}</span>
            </button>
          );
        })}
      </div>

      <div className={styles.timelineSection}>
        {steps.map((step, idx) => {
          const IconComp = STEP_ICONS[step.iconType] || Truck;
          const isExpanded = Boolean(expandedMap[step.id]);
          const isLast = idx === steps.length - 1;
          const records = Array.isArray(step.records) ? step.records : [];
          const sealed = records.some(
            (r) => r.blockchainStatus === "Đã ghi lên blockchain",
          );
          const deliveryRounds = Array.isArray(step.deliveryRounds)
            ? step.deliveryRounds
            : [];
          const supplierVehicles = Array.isArray(step.supplierVehicles)
            ? step.supplierVehicles
            : [];
          const supplierNames = Array.isArray(step.supplierNames)
            ? step.supplierNames
            : [];
          const stepPhotos = Array.isArray(step.photos) ? step.photos : [];
          // Chặng 1 (Nhà cung cấp xuất hàng) xem chi tiết qua 2 đợt nhập, bỏ nút Chi tiết niêm phong.
          const hideSealingDetail =
            step.id === "step-1" || deliveryRounds.length > 0;

          return (
            <div
              key={step.id}
              ref={(el) => {
                stepRowRefs.current[step.id] = el;
              }}
              className={styles.timelineRow}
            >
              <div className={styles.timelineTime}>{step.timeStr || "—"}</div>

              <div className={styles.timelineNode}>
                <div className={styles.nodeIconCircle}>
                  <IconComp size={16} />
                </div>
                {!isLast && <div className={styles.nodeLine} />}
              </div>

              <div
                className={`${styles.timelineCard} ${
                  highlightedStepId === step.id ? styles.timelineCardHighlight : ""
                }`}
              >
                <div className={styles.cardHeaderRow}>
                  <h4 className={styles.cardTitle}>{step.title}</h4>
                  <span
                    className={`${styles.badgeSealed} ${sealed ? "" : styles.pending}`}
                  >
                    {records.length === 0
                      ? "Chưa ghi nhận"
                      : sealed
                        ? "Đã niêm phong"
                        : "Chưa niêm phong"}
                  </span>
                </div>

                {supplierVehicles.length > 0 ? (
                  <div className={styles.supplierVehiclesList}>
                    {supplierVehicles.map((sv) => (
                      <div key={sv.id} className={styles.supplierVehicleRow}>
                        <span className={styles.cardSubtitle}>{sv.name}</span>
                        {sv.plates.length > 0 && (
                          <>
                            <span className={styles.rowDot} aria-hidden="true">
                              ·
                            </span>
                            <span className={styles.infoPill}>
                              Xe: {sv.plates.join(", ")}
                            </span>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                ) : supplierNames.length > 0 ? (
                  <div className={styles.supplierVehiclesList}>
                    {supplierNames.map((name) => (
                      <span key={name} className={styles.cardSubtitle}>
                        {name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className={styles.cardSubtitleRow}>
                    <span className={styles.cardSubtitle}>{step.subtitle}</span>
                    {(step.badges || []).map((b) => (
                      <span key={b} className={styles.infoPill}>
                        {b}
                      </span>
                    ))}
                  </div>
                )}

                {/* Chặng 1 (NCC xuất hàng): 2 đợt nhập hàng bấm để mở popup chi tiết */}
                {deliveryRounds.length > 0 && (
                  <div className={styles.roundsGrid}>
                    {deliveryRounds.map((round) => {
                      const items = round.items || [];
                      return (
                        <button
                          key={round.roundNumber}
                          type="button"
                          className={`${styles.roundCardBtn} ${
                            items.length === 0 ? styles.roundCardEmpty : ""
                          }`}
                          onClick={() => setSelectedRound(round)}
                        >
                          <div className={styles.roundCardTop}>
                            <span className={styles.roundBadge}>
                              <Package size={15} />
                              <span>{round.title}</span>
                            </span>
                            <span className={styles.roundActionHint}>
                              <span>Xem chi tiết</span>
                              <ChevronRight size={15} />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Ảnh minh chứng cho Kiểm nhận và Lưu mẫu khi có ảnh */}
                {stepPhotos.length > 0 && (
                  <div className={styles.stepPhotosGrid}>
                    {stepPhotos.map((photo) => (
                      <div key={photo.id} className={styles.stepPhotoCard}>
                        <PhotoThumb
                          photoUrl={photo.photoUrl}
                          label={photo.label}
                          onOpen={() =>
                            setZoomPhoto({
                              title: photo.title,
                              photoUrl: photo.photoUrl,
                              photoHash: photo.photoHash,
                            })
                          }
                        />
                        {photo.caption && (
                          <span className={styles.stepPhotoCaption}>
                            {photo.caption}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {!hideSealingDetail && (
                  <button
                    type="button"
                    className={styles.btnExpand}
                    onClick={() => toggleExpand(step.id)}
                    aria-expanded={isExpanded}
                  >
                    <span>Chi tiết niêm phong</span>
                    <ChevronDown
                      size={16}
                      className={`${styles.expandChevron} ${
                        isExpanded ? styles.expandChevronOpen : ""
                      }`}
                    />
                  </button>
                )}

                {!hideSealingDetail && (
                  <div
                    className={`${styles.detailCollapse} ${
                      isExpanded ? styles.detailCollapseOpen : ""
                    }`}
                    aria-hidden={!isExpanded}
                  >
                    <div className={styles.detailCollapseInner}>
                      <div className={styles.detailBox}>
                        {step.innerTitle && (
                          <div className={styles.detailHeader}>
                            <span className={styles.detailTitle}>
                              {step.innerTitle}
                            </span>
                          </div>
                        )}

                        {records.length === 0 && (
                          <p className={styles.emptyRecord}>
                            Chưa có bằng chứng blockchain cho chặng này.
                          </p>
                        )}

                        {records.map((r) => (
                          <div key={r.id} className={styles.recordBlock}>
                            <div className={styles.detailHeader}>
                              <span className={styles.detailTitle}>
                                {r.label}
                              </span>
                              {r.verifyStatus &&
                                r.verifyStatus !== "NOT_VERIFIED" && (
                                  <span
                                    className={`${styles.badgeCheckStatus} ${
                                      r.verifyStatus === "VERIFIED"
                                        ? styles.verified
                                        : r.verifyStatus === "MISMATCH" ||
                                            r.verifyStatus === "FAILED"
                                          ? styles.mismatch
                                          : ""
                                    }`}
                                  >
                                    {r.verifyLabel}
                                  </span>
                                )}
                            </div>
                            <div className={styles.detailList}>
                              <div className={styles.detailRow}>
                                <span className={styles.detailLabel}>
                                  Trạng thái
                                </span>
                                <span className={styles.detailVal}>
                                  {r.blockchainStatus}
                                </span>
                              </div>
                              <div className={styles.detailRow}>
                                <span className={styles.detailLabel}>
                                  Thời điểm ghi
                                </span>
                                <span className={styles.detailVal}>
                                  {r.recordedTime || "—"}
                                </span>
                              </div>
                              <div className={styles.detailRow}>
                                <span className={styles.detailLabel}>
                                  Mã hash
                                </span>
                                <FingerprintValue
                                  dataHash={r.txHash}
                                  shortHash={r.shortTxHash}
                                  explorerUrl={r.explorerUrl}
                                  onNotify={onNotify}
                                />
                              </div>
                              <div className={styles.detailRow}>
                                <span className={styles.detailLabel}>Khối</span>
                                <span className={styles.detailVal}>
                                  {r.blockNumber ? `#${r.blockNumber}` : "—"}
                                </span>
                              </div>
                              {r.brokenLinks.length > 0 && (
                                <p className={styles.errorNote}>
                                  Liên kết hash không khớp:{" "}
                                  {r.brokenLinks.join(", ")}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <DeliveryRoundModal
        open={Boolean(selectedRound)}
        round={selectedRound}
        onClose={() => setSelectedRound(null)}
        onNotify={onNotify}
      />

      <TraceabilityEvidencePhoto
        photo={zoomPhoto}
        onClose={() => setZoomPhoto(null)}
      />

      {showBackToStepper && (
        <button
          type="button"
          className={styles.floatingUpBtn}
          onClick={scrollToStepper}
          title="Lên thanh quy trình"
          aria-label="Cuộn lên thanh quy trình"
        >
          <ArrowUp size={20} />
        </button>
      )}
    </div>
  );
}

TraceabilityBlockchainCard.propTypes = {
  steps: PropTypes.array,
  onNotify: PropTypes.func,
};

TraceabilityBlockchainCard.defaultProps = {
  steps: [],
  onNotify: null,
};
