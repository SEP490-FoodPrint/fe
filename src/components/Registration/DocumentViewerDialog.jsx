import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Tooltip, useMediaQuery } from "@mui/material"
import CloseIcon from "@mui/icons-material/Close"
import KeyboardArrowLeftIcon from "@mui/icons-material/KeyboardArrowLeft"
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight"
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined"
import { formatFileSize } from "src/components/EvidenceFiles"
import styles from "./DocumentViewerDialog.module.scss"

export const isPdfDocument = document => String(document?.format || "").toLowerCase() === "pdf"
export const documentMeta = document => [String(document?.format || "Tệp").toUpperCase(), formatFileSize(document?.bytes)].filter(Boolean).join(" · ")

export default function DocumentViewerDialog({ documents, index, onIndexChange, onClose, loadUrl }) {
  const document = index == null ? null : documents[index] || null
  const fullScreen = useMediaQuery("(max-width:600px)")
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)")
  const [link, setLink] = useState({ id: null, url: "", error: "" })
  const [rendering, setRendering] = useState(true)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!document) return undefined
    const controller = new AbortController()
    setLink({ id: document.id, url: "", error: "" })
    setRendering(true)
    loadUrl(document, { signal: controller.signal })
      .then(url => { if (!controller.signal.aborted) setLink({ id: document.id, url, error: "" }) })
      .catch(error => { if (!controller.signal.aborted) setLink({ id: document.id, url: "", error: error.message || "Không thể tải tệp." }) })
    return () => controller.abort()
  }, [document, loadUrl, retry])

  const total = documents.length
  const go = step => { if (total > 1) onIndexChange((index + step + total) % total) }
  const onKeyDown = event => {
    if (event.key === "ArrowLeft") go(-1)
    else if (event.key === "ArrowRight") go(1)
  }
  const pdf = isPdfDocument(document)
  const url = link.id === document?.id ? link.url : ""
  const error = link.id === document?.id ? link.error : ""
  const name = document?.fileName || "Tệp minh chứng"

  return <Dialog open={Boolean(document)} onClose={onClose} onKeyDown={onKeyDown} fullScreen={fullScreen} maxWidth={false}
    transitionDuration={reducedMotion ? 0 : undefined} className={styles.dialog} aria-labelledby="document-viewer-title">
    <DialogTitle id="document-viewer-title" className={styles.title}>
      <span className={styles.heading}>
        <span className={styles.name} title={name}>{name}</span>
        <span className={styles.meta}>{documentMeta(document)}</span>
      </span>
      <IconButton onClick={onClose} aria-label="Đóng cửa sổ xem tệp"><CloseIcon /></IconButton>
    </DialogTitle>
    <DialogContent className={styles.content}>
      {error ? <Alert severity="error" className={styles.alert} action={<Button onClick={() => setRetry(value => value + 1)}>Thử lại</Button>}>{error}</Alert>
        : !url ? <div className={styles.state} role="status"><CircularProgress size={28} /><span>Đang tải tệp…</span></div>
          : <div className={styles.stage}>
            {/* PDF: spinner nằm dưới iframe trong suốt, trình xem PDF hiện lên sẽ tự che nó — không phụ thuộc vào sự kiện load
                vốn không ổn định với PDF (một số trình duyệt không bắn load hoặc tải tệp xuống thay vì hiển thị). */}
            {rendering && <div className={`${styles.state} ${styles.overlay} ${pdf ? styles.behind : ""}`} role="status"><CircularProgress size={28} /><span>Đang tải tệp…</span></div>}
            {pdf ? <iframe key={url} src={url} title={name} referrerPolicy="no-referrer" className={`${styles.frame} ${rendering ? "" : styles.ready}`} onLoad={() => setRendering(false)} />
              : <img key={url} src={url} alt={name} referrerPolicy="no-referrer" className={styles.image} onLoad={() => setRendering(false)}
                onError={() => { setRendering(false); setLink(previous => ({ ...previous, url: "", error: "Không thể hiển thị ảnh này." })) }} />}
          </div>}
    </DialogContent>
    {(total > 1 || url) && <DialogActions className={styles.actions}>
      {total > 1 ? <div className={styles.pager}>
        <Tooltip title="Tệp trước"><IconButton onClick={() => go(-1)} aria-label="Tệp trước"><KeyboardArrowLeftIcon /></IconButton></Tooltip>
        <span aria-live="polite">{index + 1} / {total}</span>
        <Tooltip title="Tệp sau"><IconButton onClick={() => go(1)} aria-label="Tệp sau"><KeyboardArrowRightIcon /></IconButton></Tooltip>
      </div> : <span />}
      {url && <div className={styles.buttons}>
        <Button component="a" href={url} target="_blank" rel="noopener noreferrer" variant="outlined" startIcon={<OpenInNewOutlinedIcon />}>Mở tab mới</Button>
      </div>}
    </DialogActions>}
  </Dialog>
}

DocumentViewerDialog.propTypes = {
  documents: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.string.isRequired, fileName: PropTypes.string, format: PropTypes.string, bytes: PropTypes.number })).isRequired,
  index: PropTypes.number,
  onIndexChange: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  loadUrl: PropTypes.func.isRequired,
}
