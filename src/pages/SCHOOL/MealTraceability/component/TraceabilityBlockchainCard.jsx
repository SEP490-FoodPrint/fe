import React, { useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import {
  ArrowUp,
  Truck,
  ClipboardCheck,
  CookingPot,
  FlaskConical,
  UtensilsCrossed,
  ChevronRight,
  Package,
  ShieldCheck,
  ShieldAlert,
  Clock3,
  HelpCircle,
} from "lucide-react";
import { differenceSummary } from "src/services/BlockchainProofService/verification";
import DeliveryRoundModal from "./DeliveryRoundModal";
import TraceabilityProofDialog from "./TraceabilityProofDialog";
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

const STATE_ICONS = {
  success: ShieldCheck,
  error: ShieldAlert,
  warning: ShieldAlert,
  info: Clock3,
  neutral: HelpCircle,
};

/** Trạng thái bằng chứng: biểu tượng + chữ, không chỉ dựa vào màu. */
export function RecordStatePill({ state }) {
  if (!state) return null;
  const Icon = STATE_ICONS[state.tone] || HelpCircle;
  return (
    <span className={`${styles.statePill} ${styles[`tone_${state.tone}`]}`}>
      <Icon size={13} aria-hidden="true" />
      <span>{state.label}</span>
    </span>
  );
}

RecordStatePill.propTypes = {
  state: PropTypes.shape({
    tone: PropTypes.string,
    label: PropTypes.string,
  }),
};

RecordStatePill.defaultProps = { state: null };

/**
 * `publicView`: trang công khai cho phụ huynh. Bản ghi đã điều chỉnh chỉ mang dấu
 * "Đã điều chỉnh", không kèm số lần hay danh sách các bản trước.
 */
export default function TraceabilityBlockchainCard({ steps, onNotify, publicView }) {
  // Giữ khoá chứ không giữ bản sao: trang tự kiểm chứng sau khi mở, popup đang
  // mở phải đổi theo kết quả vừa về thay vì đứng ở "Đang kiểm chứng".
  const [selectedRoundKey, setSelectedRoundKey] = useState(null);
  const [selectedProofId, setSelectedProofId] = useState(null);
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

  const selectedRound = useMemo(
    () =>
      (Array.isArray(steps) ? steps : [])
        .flatMap((step) => step.deliveryRounds || [])
        .find((round) => round.key === selectedRoundKey) || null,
    [steps, selectedRoundKey],
  );
  // Mỗi dòng là bản đang hiệu lực; hộp bằng chứng mở được cả các bản trước của
  // nó, nên tìm trong `history` trước — mục ở đó giữ kết luận riêng của bản ấy.
  const selectedProof = useMemo(
    () =>
      (Array.isArray(steps) ? steps : [])
        .flatMap((step) => step.records || [])
        .flatMap((record) =>
          record.history?.length ? record.history : [record],
        )
        .find((record) => record.id === selectedProofId) || null,
    [steps, selectedProofId],
  );

  if (!Array.isArray(steps) || steps.length === 0) return null;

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
              className={`${styles.stepItem} ${step.done ? "" : styles.stepPending}`}
              onClick={() => scrollToStep(step.id)}
              title={`Đi tới chặng ${step.shortLabel}${step.done ? "" : " (chưa có)"}`}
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
          const isLast = idx === steps.length - 1;
          // Đường nối chỉ xanh khi cả chặng này và chặng sau đều đã có dữ liệu.
          const lineDone = step.done && Boolean(steps[idx + 1]?.done);
          const records = Array.isArray(step.records) ? step.records : [];
          const gaps = Array.isArray(step.gaps) ? step.gaps : [];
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
          const stepClasses = Array.isArray(step.classes) ? step.classes : [];
          // Chặng 1 (Nhà cung cấp xuất hàng) xem bằng chứng trong popup đợt nhập.
          const hideRecordRows = step.id === "step-1" && deliveryRounds.length > 0;

          return (
            <div
              key={step.id}
              ref={(el) => {
                stepRowRefs.current[step.id] = el;
              }}
              className={`${styles.timelineRow} ${step.done ? "" : styles.timelineRowPending}`}
            >
              <div className={styles.timelineTime}>{step.timeStr || step.emptyTimeText || "Chưa có thời gian"}</div>

              <div className={styles.timelineNode}>
                <div className={styles.nodeIconCircle}>
                  <IconComp size={16} />
                </div>
                {!isLast && (
                  <div
                    className={`${styles.nodeLine} ${lineDone ? "" : styles.nodeLinePending}`}
                  />
                )}
              </div>

              <div
                className={`${styles.timelineCard} ${
                  highlightedStepId === step.id ? styles.timelineCardHighlight : ""
                }`}
              >
                <div className={styles.cardHeaderRow}>
                  <h4 className={styles.cardTitle}>{step.title}</h4>
                  {records.length === 0 && !step.stepState ? (
                    <span className={`${styles.statePill} ${styles.tone_neutral}`}>
                      Chưa ghi nhận
                    </span>
                  ) : (
                    <RecordStatePill state={step.stepState} />
                  )}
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
                    {step.subtitle && (
                      <span className={styles.cardSubtitle}>{step.subtitle}</span>
                    )}
                    {(step.badges || []).map((b) => (
                      <span key={b} className={styles.infoPill}>
                        {b}
                      </span>
                    ))}
                  </div>
                )}

                {stepClasses.length > 0 && (
                  <div className={styles.classBadgesList} aria-label="Chi tiết các lớp">
                    {stepClasses.map((cls) => (
                      <span key={cls.classId} className={styles.classBadgeItem}>
                        {cls.label}
                      </span>
                    ))}
                  </div>
                )}

                {/* Chặng 1 (NCC xuất hàng): các đợt nhập hàng bấm để mở popup chi tiết */}
                {deliveryRounds.length > 0 && (
                  <div className={styles.roundsGrid}>
                    {deliveryRounds.map((round) => (
                      <button
                        key={round.key}
                        type="button"
                        className={styles.roundCardBtn}
                        onClick={() => setSelectedRoundKey(round.key)}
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
                    ))}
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

                {/* Mỗi bằng chứng một dòng: nhãn nghiệp vụ, trạng thái, nút xem */}
                {!hideRecordRows && records.length > 0 && (
                  <div className={styles.recordsList}>
                    {records.map((r) => {
                      // Không khớp thì nói luôn phần nào đã đổi, khỏi phải mở popup mới biết.
                      const changed =
                        r.stateCode === "MISMATCH"
                          ? differenceSummary(r.differences)
                          : null;
                      return (
                        <div key={r.id} className={styles.recordRow}>
                          <span className={styles.recordLabel}>
                            {r.label}
                            {changed && (
                              <span className={styles.recordChange}>
                                Đã đổi: {changed}
                              </span>
                            )}
                          </span>
                          <RecordStatePill state={r.state} />
                          {r.corrections > 0 && (
                            <span
                              className={styles.correctedPill}
                              title="Đã điều chỉnh có Ban Giám hiệu duyệt; các bản trước vẫn được giữ trên blockchain."
                            >
                              {publicView
                                ? "Đã điều chỉnh"
                                : `Đã điều chỉnh ${r.corrections} lần`}
                            </span>
                          )}
                          <button
                            type="button"
                            className={styles.recordViewBtn}
                            onClick={() => setSelectedProofId(r.id)}
                          >
                            Xem bằng chứng
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Công đoạn đã niêm phong nhưng không có bằng chứng: nói lý do (BC-08) */}
                {gaps.length > 0 && (
                  <div className={styles.recordsList}>
                    {gaps.map((g) => (
                      <div key={g.id} className={styles.recordRow}>
                        <span className={styles.recordLabel}>
                          {g.label || "Công đoạn"}
                          {g.note && (
                            <span className={styles.recordNote}>{g.note}</span>
                          )}
                        </span>
                        <RecordStatePill state={g.state} />
                      </div>
                    ))}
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
        onClose={() => setSelectedRoundKey(null)}
        onNotify={onNotify}
      />

      <TraceabilityProofDialog
        proof={selectedProof}
        onClose={() => setSelectedProofId(null)}
        onSelectVersion={setSelectedProofId}
        onNotify={onNotify}
        publicView={publicView}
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
  publicView: PropTypes.bool,
};

TraceabilityBlockchainCard.defaultProps = {
  steps: [],
  onNotify: null,
  publicView: false,
};
