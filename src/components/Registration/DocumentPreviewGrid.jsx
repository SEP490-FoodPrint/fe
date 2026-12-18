import React, { useEffect, useRef, useState } from "react"
import PropTypes from "prop-types"
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined"
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined"
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined"
import DocumentViewerDialog, { documentMeta, isPdfDocument } from "./DocumentViewerDialog"
import styles from "./DocumentPreviewGrid.module.scss"

/** Chỉ xin link ký khi ô sắp hiện trên màn hình, vì link chỉ dùng được khoảng 60 giây. */
function useNearViewport(ref) {
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined")
  useEffect(() => {
    if (visible || !ref.current) return undefined
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setVisible(true)
    }, { rootMargin: "200px" })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref, visible])
  return visible
}

function ImageThumbnail({ document, loadUrl }) {
  const holder = useRef(null)
  const visible = useNearViewport(holder)
  const [state, setState] = useState({ url: "", failed: false, loaded: false })
  useEffect(() => {
    if (!visible) return undefined
    const controller = new AbortController()
    setState({ url: "", failed: false, loaded: false })
    loadUrl(document, { signal: controller.signal })
      .then(url => { if (!controller.signal.aborted) setState({ url, failed: false, loaded: false }) })
      .catch(() => { if (!controller.signal.aborted) setState({ url: "", failed: true, loaded: false }) })
    return () => controller.abort()
  }, [document, loadUrl, visible])
  return <span ref={holder} className={styles.thumbnail}>
    {state.failed ? <span className={styles.fallback}><ImageOutlinedIcon /><span>Ảnh</span></span>
      : <>
        {!state.loaded && <span className={styles.skeleton} aria-hidden="true" />}
        {state.url && <img src={state.url} alt="" referrerPolicy="no-referrer" className={state.loaded ? styles.loaded : undefined}
          onLoad={() => setState(previous => ({ ...previous, loaded: true }))}
          onError={() => setState({ url: "", failed: true, loaded: false })} />}
      </>}
  </span>
}

/**
 * Lưới tệp minh chứng có ảnh xem trước. Bấm vào một tệp để mở hộp thoại xem tệp,
 * có thể chuyển qua lại giữa các tệp trong cùng nhóm.
 */
export default function DocumentPreviewGrid({ documents, loadUrl, emptyText = "Chưa có tệp đính kèm.", label = "Tệp đính kèm" }) {
  const [active, setActive] = useState(null)
  if (!documents.length) return <p className={styles.empty}>{emptyText}</p>
  return <>
    <ul className={styles.grid} aria-label={label}>
      {documents.map((document, index) => {
        const pdf = isPdfDocument(document)
        return <li key={document.id}>
          <button type="button" className={styles.tile} onClick={() => setActive(index)} aria-label={`Xem tệp ${document.fileName || index + 1}`}>
            <span className={styles.preview}>
              {pdf ? <span className={styles.pdf}><PictureAsPdfOutlinedIcon /><span>PDF</span></span>
                : <ImageThumbnail document={document} loadUrl={loadUrl} />}
              <span className={styles.overlay} aria-hidden="true"><VisibilityOutlinedIcon />Xem</span>
            </span>
            <span className={styles.caption}>
              <span className={styles.name} title={document.fileName}>{document.fileName || "Tệp minh chứng"}</span>
              <span className={styles.meta}>{documentMeta(document)}</span>
            </span>
          </button>
        </li>
      })}
    </ul>
    <DocumentViewerDialog documents={documents} index={active} onIndexChange={setActive} onClose={() => setActive(null)} loadUrl={loadUrl} />
  </>
}

const documentShape = PropTypes.shape({
  id: PropTypes.string.isRequired,
  fileName: PropTypes.string,
  format: PropTypes.string,
  bytes: PropTypes.number,
})

DocumentPreviewGrid.propTypes = {
  documents: PropTypes.arrayOf(documentShape).isRequired,
  /** (document, { signal }) => Promise<string>: trả về link xem tệp còn hạn. Truyền hàm ổn định (khai báo ngoài component). */
  loadUrl: PropTypes.func.isRequired,
  emptyText: PropTypes.string,
  label: PropTypes.string,
}
