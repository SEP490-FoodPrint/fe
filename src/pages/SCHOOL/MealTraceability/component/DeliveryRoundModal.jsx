import React, { useState } from "react";
import PropTypes from "prop-types";
import {
  Check,
  Copy,
  Link2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, IconButton } from "@mui/material";
import { formatStepTime } from "./traceabilityBlockchainAdapter";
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

function inspectionInfo(del) {
  const approvals = Array.isArray(del?.approvals) ? del.approvals : [];
  const approved = approvals.filter((a) => a.decision === "APPROVE").length;
  const roles = approvals.length ? ` · ${approved}/${approvals.length} vai trò đạt` : "";
  if (del?.status === "RECEIVED")
    return { tone: "ok", label: `Đã kiểm tra${roles}` };
  if (del?.status === "REJECTED") return { tone: "bad", label: "Không đạt" };
  return approvals.length
    ? { tone: "wait", label: `Đang kiểm tra${roles}` }
    : { tone: "wait", label: "Chưa kiểm tra" };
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
      PaperProps={{
        className: styles.dialogPaper,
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
              const primaryProof = proofs.find((p) => p.explorerUrl || p.shortHash) || proofs[0];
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
                      <span className={styles.factLabel}>Kiểm tra</span>
                      <span className={`${styles.statusPill} ${styles[`tone_${check.tone}`]}`}>
                        {check.label}
                      </span>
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

                  {/* Bằng chứng Blockchain của đơn giao */}
                  {primaryProof && (
                    <div className={styles.proofStrip}>
                      <div className={styles.proofStatus}>
                        <Link2 size={14} />
                        <span>{primaryProof.blockchainStatus || "Đã ghi blockchain"}</span>
                        {primaryProof.recordedTime && (
                          <span className={styles.proofTime}>
                            · {primaryProof.recordedTime || formatStepTime(del.receivedAt)}
                          </span>
                        )}
                      </div>

                      <div className={styles.proofHashGroup}>
                        <span className={styles.proofHashLabel}>Mã hash:</span>
                        <FingerprintValue
                          dataHash={primaryProof.txHash}
                          shortHash={primaryProof.shortTxHash}
                          explorerUrl={primaryProof.explorerUrl}
                          onNotify={onNotify}
                        />
                        {primaryProof.blockNumber && (
                          <span className={styles.blockText}>· Khối #{primaryProof.blockNumber}</span>
                        )}
                      </div>
                    </div>
                  )}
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
