import React from "react";
import PropTypes from "prop-types";
import { X, ShieldCheck, ShieldAlert, Clock3, Link2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  useMediaQuery,
} from "@mui/material";
import { readableResult } from "src/services/BlockchainProofService/chainAdapter";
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

/**
 * Popup duy nhất cho một bằng chứng blockchain: kết quả kiểm chứng, Data Hash,
 * Tx Hash (kèm Etherscan), mạng, khối, thời điểm ghi, phiên bản và các liên
 * kết nguồn (Hash Include). Lịch sử thay đổi sẽ bổ sung ở đợt 3 (BC-04).
 */
export default function TraceabilityProofDialog({ proof, onClose, onNotify }) {
  const fullScreen = useMediaQuery("(max-width: 640px)");
  if (!proof) return null;
  const state = proof.state;
  const StateIcon = STATE_ICONS[state?.tone] || Clock3;

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      fullScreen={fullScreen}
      PaperProps={{ className: styles.dialogPaper }}
    >
      <DialogTitle className={styles.dialogHeader}>
        <div className={styles.headerText}>
          <h3 className={styles.title}>Bằng chứng blockchain</h3>
          <p className={styles.subtitle}>{proof.label}</p>
        </div>
        <IconButton
          aria-label="Đóng popup"
          onClick={onClose}
          className={styles.closeBtn}
          size="small"
        >
          <X size={18} />
        </IconButton>
      </DialogTitle>

      <DialogContent className={styles.dialogContent}>
        {/* Kết quả kiểm chứng */}
        <div className={`${styles.stateBanner} ${styles[`tone_${state?.tone || "neutral"}`]}`}>
          <StateIcon size={18} aria-hidden="true" />
          <div className={styles.stateText}>
            <span className={styles.stateLabel}>{state?.label}</span>
            {proof.verifiedAt && (
              <span className={styles.stateTime}>
                Kiểm chứng lúc {formatIso(proof.verifiedAt)}
              </span>
            )}
          </div>
        </div>
        {proof.verificationResult && proof.stateCode !== "VERIFIED" && (
          <p className={`${styles.resultText} ${styles[`text_${state?.tone}`]}`}>
            {readableResult(proof.verificationResult)}
          </p>
        )}
        {/* Dữ liệu vẫn khớp blockchain, nên không hạ nhãn; nhưng bản sao mã băm
            trong hệ thống bị sửa là việc phải nói ra. */}
        {proof.storedHashNote && (
          <p className={`${styles.resultText} ${styles.text_warning}`}>
            {proof.storedHashNote}
          </p>
        )}

        {/* Thông tin bằng chứng */}
        <div className={styles.sectionTitle}>Bằng chứng</div>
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
          <dt>Thời điểm ghi</dt>
          <dd>{proof.recordedTime || "Chưa ghi nhận"}</dd>
          <dt>Phiên bản</dt>
          <dd>{proof.version != null ? `v${proof.version}` : "—"}</dd>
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

        {/* Liên kết nguồn (Hash Include) */}
        {proof.links.length > 0 && (
          <>
            <div className={styles.sectionTitle}>Liên kết nguồn</div>
            <p className={styles.sectionHint}>
              Bằng chứng này có nhúng mã băm của các bằng chứng trước nó, nên
              sửa một khâu sẽ làm lệch các khâu sau.
            </p>
            <ul className={styles.linksList}>
              {proof.links.map((link) => {
                const st =
                  LINK_STATUS_LABELS[link.result] ||
                  LINK_STATUS_LABELS[link.status] ||
                  LINK_STATUS_LABELS.NOT_LINKED;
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
      </DialogContent>
    </Dialog>
  );
}

function formatIso(isoString) {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

TraceabilityProofDialog.propTypes = {
  proof: PropTypes.shape({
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
    blockchainStatus: PropTypes.string,
    verificationResult: PropTypes.string,
    storedHashNote: PropTypes.string,
    verifiedAt: PropTypes.string,
    links: PropTypes.array,
  }),
  onClose: PropTypes.func.isRequired,
  onNotify: PropTypes.func,
};

TraceabilityProofDialog.defaultProps = {
  proof: null,
  onNotify: null,
};
