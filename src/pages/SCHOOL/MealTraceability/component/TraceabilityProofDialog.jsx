import React, { useState } from "react";
import PropTypes from "prop-types";
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Clock3,
  Link2,
  ChevronDown,
  Loader2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  useMediaQuery,
} from "@mui/material";
import ProofChanges from "src/components/Traceability/ProofChanges";
import useProofChanges from "src/hooks/useProofChanges";
import { readableResult } from "src/services/BlockchainProofService/chainAdapter";
import {
  PROOF_VERDICTS,
  correctionCount,
} from "src/services/BlockchainProofService/verification";
import { FingerprintValue } from "./DeliveryRoundModal";
import { LINK_STATUS_LABELS } from "./traceabilityBlockchainAdapter";
import styles from "./TraceabilityProofDialog.module.scss";

const STATE_ICONS = {
  success: ShieldCheck,
  error: ShieldAlert,
  warning: ShieldAlert,
  info: Clock3,
  neutral: Clock3,
};

/** Câu nói bản đang xem đứng ở đâu trong các lần điều chỉnh. */
function versionNote(proof, publicView) {
  if (proof.latestId && proof.id !== proof.latestId)
    return `Đây là ${proof.versionLabel?.toLowerCase() || "bản trước"}, đã được thay bằng bản điều chỉnh mới hơn có Ban Giám hiệu duyệt. Bản này vẫn được giữ nguyên trên blockchain.`;
  const count = proof.corrections ?? correctionCount(proof.version);
  if (count === 0) return null;
  return publicView
    ? "Thông tin này đã được điều chỉnh có Ban Giám hiệu duyệt; các bản trước vẫn được giữ trên blockchain."
    : `Thông tin này đã được điều chỉnh ${count} lần, có Ban Giám hiệu duyệt; các bản trước vẫn được giữ trên blockchain.`;
}

/**
 * Popup một bằng chứng blockchain, viết cho phụ huynh trước: câu kết luận dễ
 * hiểu, rồi "đã thay đổi gì" khi không khớp, rồi liên kết với các bước trước.
 * Mã băm, giao dịch, mạng, khối gom vào "Thông tin kỹ thuật", đóng sẵn.
 *
 * Bản ghi đã điều chỉnh có mục "Lịch sử điều chỉnh": bản gốc và từng lần điều
 * chỉnh, mỗi bản một nhãn khớp blockchain riêng, bấm để xem bản đó. Trang công
 * khai (`publicView`) không có mục này.
 */
export default function TraceabilityProofDialog({
  proof,
  onClose,
  onSelectVersion,
  onNotify,
  publicView,
}) {
  const fullScreen = useMediaQuery("(max-width: 640px)");
  const [showTech, setShowTech] = useState(false);
  const { differences, loading } = useProofChanges(proof);
  if (!proof) return null;
  const state = proof.state;
  const checking = proof.stateCode === "CHECKING";
  const StateIcon = checking ? Loader2 : STATE_ICONS[state?.tone] || Clock3;
  const verdict = PROOF_VERDICTS[proof.stateCode] || PROOF_VERDICTS.UNCHECKED;
  // Máy chủ cũ chưa trả danh sách thay đổi: vẫn nói được trường nào lệch.
  const fallbackResult =
    proof.stateCode === "MISMATCH" && !differences && proof.verificationResult
      ? readableResult(proof.verificationResult)
      : null;

  const note = versionNote(proof, publicView);
  const history =
    !publicView && Array.isArray(proof.history) && proof.history.length > 1
      ? proof.history
      : [];

  const handleClose = () => {
    setShowTech(false);
    onClose();
  };

  return (
    <Dialog
      open
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      fullScreen={fullScreen}
      slotProps={{ paper: { className: styles.dialogPaper } }}
    >
      <DialogTitle className={styles.dialogHeader}>
        <div className={styles.headerText}>
          <h3 className={styles.title}>Bằng chứng blockchain</h3>
          <p className={styles.subtitle}>
            {proof.label}
            {history.length > 0 && proof.versionLabel
              ? ` · ${proof.versionLabel}`
              : ""}
          </p>
        </div>
        <IconButton
          aria-label="Đóng popup"
          onClick={handleClose}
          className={styles.closeBtn}
          size="small"
        >
          <X size={18} />
        </IconButton>
      </DialogTitle>

      <DialogContent className={styles.dialogContent}>
        {/* 1. Kết luận bằng lời thường */}
        <div
          className={`${styles.stateBanner} ${styles[`tone_${state?.tone || "neutral"}`]}`}
          role="status"
        >
          <StateIcon
            size={20}
            aria-hidden="true"
            className={checking ? styles.spinning : undefined}
          />
          <div className={styles.stateText}>
            <span className={styles.stateLabel}>{verdict.title}</span>
            <span className={styles.stateDesc}>{verdict.text}</span>
            {proof.recordedTime && (
              <span className={styles.stateTime}>
                Niêm phong lúc {proof.recordedTime}
              </span>
            )}
          </div>
        </div>

        {/* Dữ liệu vẫn khớp blockchain, nên không hạ nhãn; nhưng bản sao mã băm
            trong hệ thống bị sửa là việc phải nói ra. */}
        {proof.storedHashNote && (
          <p className={`${styles.resultText} ${styles.text_warning}`}>
            {proof.storedHashNote}
          </p>
        )}

        {/* 2. Đã thay đổi gì */}
        {proof.stateCode === "MISMATCH" && differences && (
          <div className={styles.changes}>
            <ProofChanges differences={differences} loading={loading} />
          </div>
        )}
        {fallbackResult && (
          <p className={`${styles.resultText} ${styles.text_error}`}>
            {fallbackResult}
          </p>
        )}

        {note && <p className={styles.versionNote}>{note}</p>}

        {history.length > 0 && (
          <>
            <div className={styles.sectionTitle}>Lịch sử điều chỉnh</div>
            <p className={styles.sectionHint}>
              Mỗi lần điều chỉnh được niêm phong thành một bản mới; bản cũ không
              bị xoá.
            </p>
            <ul className={styles.linksList}>
              {history.map((entry) => {
                const current = entry.id === proof.id;
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className={`${styles.versionRow} ${current ? styles.versionRowCurrent : ""}`}
                      onClick={() => onSelectVersion?.(entry.id)}
                      disabled={current || !onSelectVersion}
                      aria-current={current ? "true" : undefined}
                    >
                      <div className={styles.linkText}>
                        <span className={styles.linkLabel}>
                          {entry.versionLabel}
                          {entry.id === entry.latestId && " · đang dùng"}
                        </span>
                        {entry.recordedTime && (
                          <span className={styles.versionMeta}>
                            Niêm phong lúc {entry.recordedTime}
                            {current && " · đang xem"}
                          </span>
                        )}
                      </div>
                      {entry.state && (
                        <span
                          className={`${styles.linkPill} ${styles[`tone_${entry.state.tone}`]}`}
                        >
                          {entry.state.label}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {/* 3. Liên kết với các bước trước */}
        {proof.links.length > 0 && (
          <>
            <div className={styles.sectionTitle}>Liên kết với các bước trước</div>
            <p className={styles.sectionHint}>
              Mỗi bước giữ dấu của bước trước nó, nên sửa một bước sẽ làm lệch
              các bước sau.
            </p>
            <ul className={styles.linksList}>
              {proof.links.map((link) => {
                const st =
                  LINK_STATUS_LABELS[link.result] || LINK_STATUS_LABELS.NOT_LINKED;
                return (
                  <li key={link.field} className={styles.linkRow}>
                    <Link2 size={14} aria-hidden="true" />
                    <div className={styles.linkText}>
                      <span className={styles.linkLabel}>{link.label}</span>
                      {link.sourceNote && (
                        <span className={styles.linkNote}>{link.sourceNote}</span>
                      )}
                      {link.supersededNote && (
                        <span className={styles.linkNote}>
                          {link.supersededNote}
                        </span>
                      )}
                    </div>
                    <span
                      className={`${styles.linkPill} ${styles[`tone_${st.tone}`]}`}
                    >
                      {st.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {/* 4. Thông tin kỹ thuật, đóng sẵn */}
        <button
          type="button"
          className={styles.techToggle}
          onClick={() => setShowTech((open) => !open)}
          aria-expanded={showTech}
        >
          <span>Thông tin kỹ thuật</span>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={showTech ? styles.chevronOpen : undefined}
          />
        </button>
        {showTech && (
          <div className={styles.techBody}>
            <dl className={styles.factsList}>
              <dt>Mã băm dữ liệu (Data Hash)</dt>
              <dd>
                <FingerprintValue
                  dataHash={proof.dataHash}
                  shortHash={proof.shortHash}
                  onNotify={onNotify}
                />
              </dd>
              <dt>Mã giao dịch (Tx Hash)</dt>
              <dd>
                {proof.txHash ? (
                  <FingerprintValue
                    dataHash={proof.txHash}
                    shortHash={proof.shortTxHash}
                    explorerUrl={proof.explorerUrl}
                    onNotify={onNotify}
                  />
                ) : (
                  <span className={styles.muted}>Chưa có giao dịch</span>
                )}
              </dd>
              <dt>Trạng thái ghi</dt>
              <dd>{proof.blockchainStatus}</dd>
              <dt>Mạng</dt>
              <dd>{proof.networkName || "—"}</dd>
              <dt>Khối</dt>
              <dd>{proof.blockNumber ? `#${proof.blockNumber}` : "Chưa có"}</dd>
              <dt>Phiên bản</dt>
              <dd>{proof.versionLabel || "—"}</dd>
            </dl>
            {proof.explorerUrl && (
              <a
                className={styles.explorerLink}
                href={proof.explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Xem giao dịch trên Etherscan
              </a>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

TraceabilityProofDialog.propTypes = {
  proof: PropTypes.shape({
    id: PropTypes.string,
    kind: PropTypes.string,
    label: PropTypes.string,
    stateCode: PropTypes.string,
    state: PropTypes.object,
    dataHash: PropTypes.string,
    shortHash: PropTypes.string,
    txHash: PropTypes.string,
    shortTxHash: PropTypes.string,
    blockNumber: PropTypes.string,
    networkName: PropTypes.string,
    explorerUrl: PropTypes.string,
    recordedTime: PropTypes.string,
    version: PropTypes.number,
    versionLabel: PropTypes.string,
    corrections: PropTypes.number,
    latestId: PropTypes.string,
    history: PropTypes.array,
    blockchainStatus: PropTypes.string,
    verificationResult: PropTypes.string,
    storedHashNote: PropTypes.string,
    differences: PropTypes.object,
    links: PropTypes.array,
  }),
  onClose: PropTypes.func.isRequired,
  onSelectVersion: PropTypes.func,
  onNotify: PropTypes.func,
  publicView: PropTypes.bool,
};

TraceabilityProofDialog.defaultProps = {
  proof: null,
  onSelectVersion: null,
  onNotify: null,
  publicView: false,
};
