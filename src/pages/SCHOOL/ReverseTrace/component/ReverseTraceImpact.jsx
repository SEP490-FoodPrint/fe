import React from "react"
import PropTypes from "prop-types"
import { Alert, AlertTitle, Button, CircularProgress } from "@mui/material"
import { ShieldCheck } from "lucide-react"
import { IMPACT_NOTE, formatDay, impactRows, mealLabel } from "src/services/BlockchainProofService/traceAdapter"
import styles from "./ReverseTraceImpact.module.scss"

/**
 * "Phạm vi cần kiểm tra": what the board has to go and check. Portions stay per
 * dish — adding them across dishes would overstate how many children ate the lot.
 * The note under the counts says out loud that this is not a conclusion.
 */
export default function ReverseTraceImpact({ result, onVerify, verifying = false, canVerify = true }) {
  const { impact, verificationNote, truncationNote } = result
  const rows = impactRows(impact)

  return (
    <section className={styles.card} aria-labelledby="trace-impact-title">
      <div className={styles.head}>
        <h2 id="trace-impact-title" className={styles.title}>
          Phạm vi cần kiểm tra
        </h2>
        {canVerify && (
          <Button
            size="small"
            variant="outlined"
            onClick={onVerify}
            disabled={verifying}
            startIcon={verifying ? <CircularProgress size={14} color="inherit" /> : <ShieldCheck size={16} />}
          >
            {verifying ? "Đang kiểm chứng…" : result.verification ? "Kiểm chứng lại" : "Kiểm chứng blockchain"}
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <p className={styles.empty}>Bản ghi này chưa liên quan tới mẻ nấu, mẫu lưu hay lớp nào.</p>
      ) : (
        <dl className={styles.counts}>
          {rows.map(row => (
            <div key={row.key} className={styles.count}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {impact.portionsByDish.length > 0 && (
        <div className={styles.block}>
          <h3 className={styles.blockTitle}>Số suất theo từng món</h3>
          <ul className={styles.lines}>
            {impact.portionsByDish.map(row => (
              <li key={row.dish}>
                <span>{row.dish}</span>
                <strong>{row.portions} suất</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {impact.meals.length > 0 && (
        <div className={styles.block}>
          <h3 className={styles.blockTitle}>Bữa ăn liên quan</h3>
          <ul className={styles.chips}>
            {impact.meals.map(meal => (
              <li key={`${meal.date}:${meal.mealType}`}>{`${formatDay(meal.date)} · ${mealLabel(meal)}`}</li>
            ))}
          </ul>
        </div>
      )}

      {impact.seasoningMeals.length > 0 && (
        <div className={styles.block}>
          <h3 className={styles.blockTitle}>Bữa dùng lô này làm gia vị chung</h3>
          <ul className={styles.chips}>
            {impact.seasoningMeals.map(meal => (
              <li key={`${meal.date}:${meal.mealType}`}>{`${formatDay(meal.date)} · ${mealLabel(meal)}`}</li>
            ))}
          </ul>
          <p className={styles.note}>Gia vị chung áp dụng cho toàn trường, không tính riêng theo lớp.</p>
        </div>
      )}

      {verificationNote && (
        <Alert severity={verificationNote.tone} className={styles.alert}>
          {/* Kết luận cho cả phạm vi đứng trước; chi tiết từng bằng chứng ở dưới. */}
          {verificationNote.headline && <AlertTitle>{verificationNote.headline}</AlertTitle>}
          {verificationNote.text}
        </Alert>
      )}

      {truncationNote && (
        <Alert severity="warning" className={styles.alert}>
          {truncationNote}
        </Alert>
      )}

      <p className={styles.note}>{IMPACT_NOTE}</p>
    </section>
  )
}

ReverseTraceImpact.propTypes = {
  result: PropTypes.shape({
    impact: PropTypes.object.isRequired,
    verification: PropTypes.object,
    verificationNote: PropTypes.object,
    truncationNote: PropTypes.string,
  }).isRequired,
  onVerify: PropTypes.func.isRequired,
  verifying: PropTypes.bool,
  canVerify: PropTypes.bool,
}
