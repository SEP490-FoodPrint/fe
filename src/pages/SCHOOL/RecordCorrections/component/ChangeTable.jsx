import React, { useState } from "react"
import PropTypes from "prop-types"
import { Dialog, DialogContent, DialogTitle, IconButton } from "@mui/material"
import { ArrowRight, X } from "lucide-react"
import { formatValue } from "../correctionFormat"
import styles from "./ChangeTable.module.scss"

/** Ảnh trước/sau của một thay đổi ảnh; không có link hoặc ảnh không tải được thì giữ chữ mô tả. */
function PhotoValue({ url, text, title, className, onOpen }) {
  const [failed, setFailed] = useState(false)
  if (!url || failed) return <span className={className}>{text}</span>
  return (
    <button type="button" className={styles.photo} onClick={() => onOpen({ url, title })} aria-label={`Xem ${title.toLowerCase()}`}>
      <img src={url} alt={title} onError={() => setFailed(true)} />
    </button>
  )
}

PhotoValue.propTypes = {
  url: PropTypes.string,
  text: PropTypes.string,
  title: PropTypes.string.isRequired,
  className: PropTypes.string,
  onOpen: PropTypes.func.isRequired,
}

/** Mỗi dòng là một trường của đối tượng thay đổi: giá trị trước và giá trị xin đổi. */
function ChangeTable({ changes }) {
  const [zoom, setZoom] = useState(null)
  const withDish = changes.some(change => change.dishName)
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
      <thead>
        <tr>
          <th>Đối tượng</th>
          {withDish && <th>Món</th>}
          <th>Nội dung</th>
          <th>Thay đổi</th>
        </tr>
      </thead>
      <tbody>
        {changes.map((change, idx) => {
          const target = change.target || {}
          const key = `${target.deliveryItemId || ""}:${target.lotId || ""}:${target.dishId || ""}:${target.mealAllocationId || ""}:${target.storageUnitId || ""}:${target.roleId || ""}:${change.field}:${idx}`
          const fromText = change.fromDisplay ?? formatValue(change.from, change.unit, change.field)
          const toText = change.toDisplay ?? formatValue(change.to, change.unit, change.field)
          const isPhoto = change.field === "photoHash"
          return (
            <tr key={key}>
              <td>{change.label}</td>
              {withDish && <td>{change.dishName || ""}</td>}
              <td>{change.fieldLabel}</td>
              <td>
                <span className={isPhoto ? styles.photoPair : undefined}>
                  {isPhoto ? (
                    <PhotoValue url={change.fromPhotoUrl} text={fromText} title="Ảnh trước khi sửa" className={styles.from} onOpen={setZoom} />
                  ) : (
                    <span className={styles.from}>{fromText}</span>
                  )}
                  <ArrowRight size={14} className={styles.arrow} aria-label="thành" />
                  {isPhoto ? (
                    <PhotoValue url={change.toPhotoUrl} text={toText} title="Ảnh xin đổi" className={styles.to} onOpen={setZoom} />
                  ) : (
                    <span className={styles.to}>{toText}</span>
                  )}
                </span>
              </td>
            </tr>
          )
        })}
      </tbody>
      </table>
      <Dialog open={Boolean(zoom)} onClose={() => setZoom(null)} maxWidth="md" fullWidth>
        {zoom && (
          <>
            <DialogTitle className={styles.zoomTitle}>
              {zoom.title}
              <IconButton onClick={() => setZoom(null)} aria-label="Đóng">
                <X size={18} />
              </IconButton>
            </DialogTitle>
            <DialogContent>
              <img className={styles.zoomImage} src={zoom.url} alt={zoom.title} />
            </DialogContent>
          </>
        )}
      </Dialog>
    </div>
  )
}

ChangeTable.propTypes = {
  changes: PropTypes.arrayOf(
    PropTypes.shape({
      target: PropTypes.object,
      label: PropTypes.string,
      dishName: PropTypes.string,
      field: PropTypes.string.isRequired,
      fieldLabel: PropTypes.string,
      from: PropTypes.string,
      to: PropTypes.string,
      fromDisplay: PropTypes.string,
      toDisplay: PropTypes.string,
      fromPhotoUrl: PropTypes.string,
      toPhotoUrl: PropTypes.string,
      unit: PropTypes.string,
    }),
  ).isRequired,
}

export default ChangeTable
