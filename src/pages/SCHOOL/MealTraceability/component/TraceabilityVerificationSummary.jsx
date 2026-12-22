import React from "react";
import PropTypes from "prop-types";
import {
  ShieldCheck,
  ShieldAlert,
  ShieldQuestion,
  RefreshCcw,
  Loader2,
} from "lucide-react";
import styles from "./TraceabilityVerificationSummary.module.scss";

const TONE_ICONS = {
  success: ShieldCheck,
  error: ShieldAlert,
  warning: ShieldAlert,
  info: ShieldQuestion,
  neutral: ShieldQuestion,
};

/**
 * Tổng quan xác thực toàn chuỗi. Trang tự kiểm chứng ngay khi mở nên không có
 * nút "Kiểm chứng" để người xem phải hiểu: lúc chờ thì ghi "Đang kiểm chứng",
 * có kết quả thì hiện số đếm theo nhãn. Chỉ khi lượt tự kiểm không chạy được
 * mới có nút Thử lại. Không bao giờ tự hiện màu xanh khi chưa kiểm chứng.
 */
export default function TraceabilityVerificationSummary({
  summary,
  onRetry,
  onSelectDish,
}) {
  if (!summary) return null;
  const Icon = summary.checking
    ? Loader2
    : TONE_ICONS[summary.tone] || ShieldQuestion;
  const { counts } = summary;
  const otherDishes = Array.isArray(summary.otherDishes)
    ? summary.otherDishes
    : [];
  const chips = summary.checked
    ? [
        counts.verified > 0 && {
          key: "verified",
          tone: "success",
          text: `${counts.verified} khớp`,
        },
        counts.mismatched > 0 && {
          key: "mismatched",
          tone: "error",
          text: `${counts.mismatched} sai lệch`,
        },
        counts.pending > 0 && {
          key: "pending",
          tone: "info",
          text: `${counts.pending} đang ghi nhận`,
        },
        counts.missing > 0 && {
          key: "missing",
          tone: "warning",
          text: `${counts.missing} thiếu bằng chứng`,
        },
        counts.unverifiable > 0 && {
          key: "unverifiable",
          tone: "warning",
          text: `${counts.unverifiable} chưa kiểm được`,
        },
      ].filter(Boolean)
    : [];

  return (
    <section
      className={`${styles.summaryCard} ${styles[`tone_${summary.tone}`]}`}
      aria-live="polite"
      aria-busy={summary.checking || undefined}
    >
      <div className={styles.summaryMain}>
        <span className={styles.summaryIcon} aria-hidden="true">
          <Icon
            size={20}
            className={summary.checking ? styles.spinning : undefined}
          />
        </span>
        <div className={styles.summaryText}>
          <div className={styles.headlineRow}>
            <span className={styles.headline}>{summary.headline}</span>
            {summary.verifiedAtText && (
              <span className={styles.verifiedAt}>
                Tự động kiểm chứng lúc {summary.verifiedAtText}
              </span>
            )}
          </div>
          {chips.length > 0 && (
            <div className={styles.chipsRow}>
              {chips.map((chip) => (
                <span
                  key={chip.key}
                  className={`${styles.chip} ${styles[`chip_${chip.tone}`]}`}
                >
                  {chip.text}
                </span>
              ))}
            </div>
          )}
          {summary.detail && (
            <p className={styles.detail}>{summary.detail}</p>
          )}
          {otherDishes.length > 0 && (
            <p className={styles.otherDishes}>
              <ShieldAlert size={14} aria-hidden="true" />
              <span>
                Món khác trong bữa có sai lệch:{" "}
                {otherDishes.map((d, index) => (
                  <React.Fragment key={d.dishId}>
                    {index > 0 && ", "}
                    {onSelectDish ? (
                      <button
                        type="button"
                        className={styles.dishLink}
                        onClick={() => onSelectDish(d.dishId)}
                      >
                        {d.dishName}
                      </button>
                    ) : (
                      <strong>{d.dishName}</strong>
                    )}
                  </React.Fragment>
                ))}
              </span>
            </p>
          )}
        </div>
      </div>

      {onRetry && !summary.checking && (
        <button type="button" className={styles.verifyBtn} onClick={onRetry}>
          {summary.canRetry || summary.checked ? (
            <RefreshCcw size={15} aria-hidden="true" />
          ) : (
            <ShieldCheck size={15} aria-hidden="true" />
          )}
          <span>
            {summary.canRetry
              ? "Thử lại"
              : summary.checked
                ? "Kiểm tra lại"
                : "Kiểm tra"}
          </span>
        </button>
      )}
    </section>
  );
}

TraceabilityVerificationSummary.propTypes = {
  summary: PropTypes.shape({
    checked: PropTypes.bool,
    checking: PropTypes.bool,
    canRetry: PropTypes.bool,
    tone: PropTypes.string,
    headline: PropTypes.string,
    detail: PropTypes.string,
    counts: PropTypes.object,
    total: PropTypes.number,
    verifiedAtText: PropTypes.string,
    otherDishes: PropTypes.arrayOf(
      PropTypes.shape({ dishId: PropTypes.string, dishName: PropTypes.string }),
    ),
  }),
  onRetry: PropTypes.func,
  onSelectDish: PropTypes.func,
};

TraceabilityVerificationSummary.defaultProps = {
  summary: null,
  onRetry: null,
  onSelectDish: null,
};
