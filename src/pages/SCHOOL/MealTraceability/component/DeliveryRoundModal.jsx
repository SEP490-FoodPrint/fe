import React, { useState } from "react";
import PropTypes from "prop-types";
import {
  Check,
  ChevronDown,
  Copy,
  Link2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, IconButton } from "@mui/material";
import ProofChanges from "src/components/Traceability/ProofChanges";
import useProofChanges from "src/hooks/useProofChanges";
import {
  PROOF_VERDICTS,
  versionLabel,
} from "src/services/BlockchainProofService/verification";
import {
  LINK_STATUS_LABELS,
  inspectionRoleLabel,
} from "./traceabilityBlockchainAdapter";
import styles from "./DeliveryRoundModal.module.scss";

const pad = (n) => String(n).padStart(2, "0");
const parse = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const hm = (v) => {
  const d = parse(v);
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : null;
};
const dmy = (v) => {
  const d = parse(v);
  return d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : "";
};
const formatDay = (value) => {
  const [y, m, d] = String(value || "").slice(0, 10).split("-");
  return d ? `${d}/${m}/${y}` : "—";
};

/**
 * Kết quả kiểm nhận bằng lời thường: đạt hay không, và bộ phận nào đã đồng ý hay không
 * đồng ý. "4/4 vai trò đạt" không nói được ai đã kiểm.
 */
function inspectionInfo(del) {
  const approvals = Array.isArray(del?.approvals) ? del.approvals : [];
  const names = (decision) =>
    approvals
      .filter((a) => a.decision === decision)
      .map((a) => inspectionRoleLabel(a))
      .join(", ");
  const agreed = names("APPROVE");
  const refused = names("REJECT");
  const detail = [
    agreed && `Đồng ý: ${agreed}`,
    refused && `Không đồng ý: ${refused}`,
  ]
    .filter(Boolean)
    .join(" · ");
  if (del?.status === "RECEIVED")
    return { tone: "ok", label: "Kiểm nhận đạt", detail };
  if (del?.status === "REJECTED")
    return { tone: "bad", label: "Không đạt, trả hàng", detail };
  return approvals.length
    ? {
        tone: "wait",
        label: "Đang kiểm nhận",
        detail: `${approvals.length} bộ phận đã cho ý kiến${detail ? ` · ${detail}` : ""}`,
      }
    : { tone: "wait", label: "Chưa kiểm nhận", detail: "" };
}

export function FingerprintValue({ dataHash, shortHash, explorerUrl, onNotify }) {
  const [copied, setCopied] = useState(false);

  if (!shortHash && !dataHash) {
    return <span className={styles.hashMuted}>—</span>;
  }

  const handleCopy = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const text = dataHash || shortHash;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify?.("Đã sao chép mã hash");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify?.("Không sao chép được mã hash");
    }
  };

  return (
    <span className={styles.fingerprintWrap}>
      {explorerUrl ? (
        <a
          href={explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.hashExplorerLink}
          title={dataHash ? `${dataHash} (Bấm để xem trên Explorer)` : "Xem giao dịch trên Explorer"}
        >
          {shortHash || dataHash}
        </a>
      ) : (
        <span className={styles.hashPlain} title={dataHash}>
          {shortHash || dataHash}
        </span>
      )}

      <button
        type="button"
        className={`${styles.copyBtn} ${copied ? styles.copied : ""}`}
        onClick={handleCopy}
        title="Sao chép mã hash"
        aria-label="Sao chép mã hash"
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
      </button>
    </span>
  );
}

FingerprintValue.propTypes = {
  dataHash: PropTypes.string,
  shortHash: PropTypes.string,
  explorerUrl: PropTypes.string,
  onNotify: PropTypes.func,
};

const EVENT_SHORT_LABELS = {
  DELIVERY_DECLARED: "Khai báo giao hàng",
  DELIVERY_INSPECTED: "Biên bản kiểm nhận",
};

/**
 * Chi tiết một bằng chứng của phiếu giao: kết luận bằng lời thường và "đã thay đổi
 * gì" đứng trước, các mã kỹ thuật đứng sau.
 */
function ProofRowDetail({ proof: p, onNotify }) {
  const { differences, loading } = useProofChanges(p);
  const verdict = PROOF_VERDICTS[p.stateCode] || PROOF_VERDICTS.UNCHECKED;
  return (
    <div className={styles.proofDetail}>
      <p className={styles.proofVerdict}>
        <strong>{verdict.title}.</strong> {verdict.text}
      </p>
      {p.stateCode === "MISMATCH" && differences && (
        <ProofChanges differences={differences} loading={loading} />
      )}
      <dl className={styles.proofDetailGrid}>
        <dt>Mã băm dữ liệu (Data Hash)</dt>
        <dd>
          <FingerprintValue
            dataHash={p.dataHash}
            shortHash={p.shortHash}
            onNotify={onNotify}
          />
        </dd>
        <dt>Mã giao dịch (Tx Hash)</dt>
        <dd>
          {p.txHash ? (
            <FingerprintValue
              dataHash={p.txHash}
              shortHash={p.shortTxHash}
              explorerUrl={p.explorerUrl}
              onNotify={onNotify}
            />
          ) : (
            <span className={styles.hashMuted}>Chưa có giao dịch</span>
          )}
        </dd>
        <dt>Trạng thái ghi</dt>
        <dd>{p.blockchainStatus}</dd>
        <dt>Mạng</dt>
        <dd>{p.networkName || "—"}</dd>
        <dt>Khối</dt>
        <dd>{p.blockNumber ? `#${p.blockNumber}` : "Chưa có"}</dd>
        <dt>Thời điểm ghi</dt>
        <dd>{p.recordedTime || "Chưa ghi nhận"}</dd>
        <dt>Phiên bản</dt>
        <dd>{versionLabel(p.version) || "—"}</dd>
      </dl>

      {Array.isArray(p.links) && p.links.length > 0 && (
        <ul className={styles.proofLinksList}>
          {p.links.map((link) => {
            const st =
              LINK_STATUS_LABELS[link.result] ||
              LINK_STATUS_LABELS.NOT_LINKED;
            return (
              <li key={link.field}>
                Liên kết với {link.label}:{" "}
                <strong className={styles[`ptext_${st.tone}`]}>
                  {st.label}
                </strong>
                {link.sourceNote ? ` · ${link.sourceNote}` : ""}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

ProofRowDetail.propTypes = {
  proof: PropTypes.object.isRequired,
  onNotify: PropTypes.func,
};

ProofRowDetail.defaultProps = { onNotify: null };

/**
 * Dải bằng chứng của một phiếu giao: mỗi bằng chứng một dòng, mở rộng tại chỗ
 * (không mở popup thứ hai chồng lên popup đợt nhập).
 */
function ProofRows({ proofs, onNotify }) {
  const [openId, setOpenId] = useState(null);
  if (!proofs.length) return null;
  // Một bằng chứng đã điều chỉnh có nhiều bản; ghi rõ bản nào để các dòng không
  // trông giống hệt nhau.
  const versionsOf = (eventType) =>
    proofs.filter((proof) => proof.eventType === eventType).length;

  return (
    <div className={styles.proofRows}>
      {proofs.map((p) => {
        const isOpen = openId === p.id;
        return (
          <div key={p.id} className={styles.proofRowItem}>
            <button
              type="button"
              className={styles.proofRowHead}
              onClick={() => setOpenId(isOpen ? null : p.id)}
              aria-expanded={isOpen}
            >
              <Link2 size={14} aria-hidden="true" />
              <span className={styles.proofRowTitle}>
                {EVENT_SHORT_LABELS[p.eventType] || "Bằng chứng blockchain"}
                {versionsOf(p.eventType) > 1 && p.versionLabel
                  ? ` · ${p.versionLabel}`
                  : ""}
              </span>
              {p.state && (
                <span
                  className={`${styles.statusPill} ${styles[`ptone_${p.state.tone}`]}`}
                >
                  {p.state.label}
                </span>
              )}
              <ChevronDown
                size={15}
                className={`${styles.proofChevron} ${isOpen ? styles.proofChevronOpen : ""}`}
                aria-hidden="true"
              />
            </button>

            {isOpen && <ProofRowDetail proof={p} onNotify={onNotify} />}
          </div>
        );
      })}
    </div>
  );
}

ProofRows.propTypes = {
  proofs: PropTypes.array.isRequired,
  onNotify: PropTypes.func,
};

ProofRows.defaultProps = { onNotify: null };

export default function DeliveryRoundModal({ open, round, onClose, onNotify }) {
  if (!round) return null;
  const items = Array.isArray(round.items) ? round.items : [];
  const totalLots = items.reduce((sum, item) => sum + (item.delivery?.lots?.length || 0), 0);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      slotProps={{
        paper: { className: styles.dialogPaper },
      }}
    >
      <DialogTitle className={styles.dialogHeader}>
        <div className={styles.headerLeft}>
          <span className={styles.headerIconBox} aria-hidden="true">
            <Truck size={19} />
          </span>
          <div>
            <h3 className={styles.modalTitle}>{round.title}</h3>
            <p className={styles.modalSubtitle}>
              {items.length > 0
                ? `${items.length} đơn giao hàng · ${totalLots} lô nguyên liệu`
                : "Chưa ghi nhận đơn giao hàng trong đợt này"}
            </p>
          </div>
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
        {items.length === 0 ? (
          <div className={styles.emptyBox}>
            <PackageCheck size={30} className={styles.emptyIcon} />
            <p className={styles.emptyTitle}>Chưa có dữ liệu nhập hàng ở đợt này</p>
            <p className={styles.emptyDesc}>
              Món ăn này không sử dụng nguyên liệu được giao trong {round.title.toLowerCase()}.
            </p>
          </div>
        ) : (
          <div className={styles.entriesList}>
            {items.map((entry) => {
              const { delivery: del, supplier, declarationProofs, inspectionProofs } = entry;
              const check = inspectionInfo(del);
              const lots = Array.isArray(del.lots) ? del.lots : [];
              const proofs = [...(declarationProofs || []), ...(inspectionProofs || [])];
              const arrivedTime = hm(del.arrivedAt);
              const arrivedDate = dmy(del.arrivedAt);
              const receivedTime = hm(del.receivedAt);
              const receivedDate = dmy(del.receivedAt);

              return (
                <article key={del.id} className={styles.deliveryCard}>
                  {/* Thông tin Nhà cung cấp (không avatar) */}
                  <div className={styles.supplierHeader}>
                    <div className={styles.supplierText}>
                      <h4 className={styles.supplierName}>{supplier.name}</h4>
                      <div className={styles.supplierMeta}>
                        {supplier.taxCode && <span>MST: {supplier.taxCode}</span>}
                        {supplier.address && (
                          <span className={styles.addrSpan}>
                            <MapPin size={12} />
                            <span>{supplier.address}</span>
                          </span>
                        )}
                        {supplier.certifications?.map((c) => (
                          <span
                            key={`${c.certificationType}-${c.certificateNo}`}
                            className={styles.certInline}
                            title={`Số ${c.certificateNo}${c.expiryDate ? ` · Hiệu lực đến ${formatDay(c.expiryDate)}` : ""}`}
                          >
                            <ShieldCheck size={12} />
                            <span>
                              {c.certificationType}
                              {c.certificateNo ? ` (${c.certificateNo})` : ""}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>

                    {del.orderType && (
                      <span className={styles.orderTypeChip}>
                        {del.orderType === "DRY_STOCK"
                          ? "Đồ lưu kho"
                          : `Đồ tươi · Đợt ${del.batchNo || round.roundNumber}`}
                      </span>
                    )}
                  </div>

                  {/* Thông tin đơn giao & kiểm tra */}
                  <div className={styles.factsGrid}>
                    <div className={styles.factCell}>
                      <span className={styles.factLabel}>Mã đơn giao</span>
                      <span className={styles.factValStrong}>{del.deliveryNo || "—"}</span>
                    </div>

                    <div className={styles.factCell}>
                      <span className={styles.factLabel}>Biển số xe</span>
                      <span className={del.vehiclePlate ? styles.factValStrong : styles.factMuted}>
                        {del.vehiclePlate || "Chưa khai báo"}
                      </span>
                    </div>

                    <div className={styles.factCell}>
                      <span className={styles.factLabel}>Thời gian giao &amp; nhận</span>
                      <div className={styles.timeStack}>
                        {receivedTime ? (
                          <span className={styles.factVal}>
                            Nhận lúc <strong>{receivedTime}</strong> ({receivedDate})
                          </span>
                        ) : (
                          <span className={styles.factMuted}>Chưa nhận hàng</span>
                        )}
                        {arrivedTime && (
                          <span className={styles.arrivedLine}>
                            Xe đến lúc <strong>{arrivedTime}</strong> ({arrivedDate})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className={styles.factCell}>
                      <span className={styles.factLabel}>Kiểm nhận</span>
                      <span className={`${styles.statusPill} ${styles[`tone_${check.tone}`]}`}>
                        {check.label}
                      </span>
                      {check.detail && (
                        <span className={styles.checkDetail}>{check.detail}</span>
                      )}
                    </div>
                  </div>

                  {/* Nguồn gốc lô nguyên liệu */}
                  <div className={styles.lotsSection}>
                    <div className={styles.lotsHeader}>
                      Nguyên liệu sử dụng ({lots.length} lô)
                    </div>
                    {lots.length === 0 ? (
                      <p className={styles.noLots}>Chưa có lô nguyên liệu gắn với đơn giao này.</p>
                    ) : (
                      <div className={styles.lotsGrid}>
                        {lots.map((lot) => (
                          <div key={lot.ingredientLotId} className={styles.lotCard}>
                            <div className={styles.lotTopRow}>
                              <span className={styles.lotName}>{lot.ingredientName}</span>
                              <span className={styles.lotCode}>{lot.lotCode}</span>
                            </div>

                            <div className={styles.lotDates}>
                              {lot.manufactureDate && (
                                <span>NSX: {formatDay(lot.manufactureDate)}</span>
                              )}
                              {lot.expiryDate && <span>HSD: {formatDay(lot.expiryDate)}</span>}
                            </div>

                            {lot.sourceFacility && (
                              <div className={styles.sourceLine}>
                                <span className={styles.sourceName}>
                                  {lot.sourceFacility.name}
                                </span>
                                {lot.sourceFacility.address && (
                                  <span className={styles.sourceAddr}>
                                    <MapPin size={12} className={styles.sourcePinIcon} />
                                    <span>{lot.sourceFacility.address}</span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Bằng chứng Blockchain của đơn giao: mỗi bằng chứng một dòng */}
                  <ProofRows proofs={proofs} onNotify={onNotify} />
                </article>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

DeliveryRoundModal.propTypes = {
  open: PropTypes.bool.isRequired,
  round: PropTypes.shape({
    roundNumber: PropTypes.number,
    title: PropTypes.string,
    items: PropTypes.array,
  }),
  onClose: PropTypes.func.isRequired,
  onNotify: PropTypes.func,
};

DeliveryRoundModal.defaultProps = {
  round: null,
  onNotify: null,
};
