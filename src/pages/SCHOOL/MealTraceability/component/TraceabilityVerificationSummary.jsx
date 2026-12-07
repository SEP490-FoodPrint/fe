import React from "react";
import PropTypes from "prop-types";
import {
  ShieldCheck,
  ShieldAlert,
  ShieldQuestion,
  RefreshCcw,
} from "lucide-react";
import styles from "./TraceabilityVerificationSummary.module.scss";

const TONE_ICONS = {
  success: ShieldCheck,
  error: ShieldAlert,
  warning: ShieldAlert,
  neutral: ShieldQuestion,
};

/**
 * Tổng quan xác thực toàn chuỗi (BC-05 đợt 1): trước khi kiểm chứng chỉ ghi
 * "Chưa kiểm chứng" và nút Kiểm chứng; sau khi kiểm hiện số đếm theo nhãn.
 * Không bao giờ tự hiện màu xanh khi chưa kiểm chứng trực tiếp.
 */
export default function TraceabilityVerificationSummary({
  summary,
  verifying,
  cooldown,
  onVerify,
}) {
  if (!summary) return null;
  const Icon = TONE_ICONS[summary.tone] || ShieldQuestion;
  const { counts } = summary;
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

  const canVerify = summary.total > 0 || Boolean(summary.detail);
  const busyText = verifying
    ? "Đang kiểm chứng..."
    : summary.checked
      ? "Kiểm chứng lại"
      : "Kiểm chứng";

  return (
    <section
      className={`${styles.summaryCard} ${styles[`tone_${summary.tone}`]}`}
      aria-live="polite"
    >
      <div className={styles.summaryMain}>
        <span className={styles.summaryIcon} aria-hidden="true">
          <Icon size={20} />
        </span>
        <div className={styles.summaryText}>
          <div className={styles.headlineRow}>
            <span className={styles.headline}>{summary.headline}</span>
            {summary.verifiedAtText && (
              <span className={styles.verifiedAt}>
                Kiểm chứng lúc {summary.verifiedAtText}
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
        </div>
      </div>

      {canVerify && (
        <button
          type="button"
          className={styles.verifyBtn}
          onClick={onVerify}
          disabled={verifying || cooldown}
          title={
            cooldown
              ? "Vui lòng chờ một chút trước khi kiểm chứng lại"
              : "Đối chiếu dữ liệu với blockchain"
          }
        >
          <RefreshCcw
            size={15}
            className={verifying ? styles.spinning : undefined}
            aria-hidden="true"
          />
          <span>{busyText}</span>
        </button>
      )}
    </section>
  );
}

TraceabilityVerificationSummary.propTypes = {
  summary: PropTypes.shape({
    checked: PropTypes.bool,
    tone: PropTypes.string,
    headline: PropTypes.string,
    detail: PropTypes.string,
    counts: PropTypes.object,
    total: PropTypes.number,
    verifiedAtText: PropTypes.string,
  }),
  verifying: PropTypes.bool,
  cooldown: PropTypes.bool,
  onVerify: PropTypes.func,
};

TraceabilityVerificationSummary.defaultProps = {
  summary: null,
  verifying: false,
  cooldown: false,
  onVerify: null,
};
