import React, { useRef } from "react"
import { Button, IconButton } from "@mui/material"
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined"
import CloseIcon from "@mui/icons-material/Close"
import { appendDocumentFiles } from "src/services/AuthService/onboarding"
import styles from "./DocumentUpload.module.scss"

export default function DocumentUpload({ id, title, label, files, onChange, error, multiple = true, existingDocuments = [], onRemoveExisting, disabled = false, readOnly = false }) {
  const input = useRef(null)
  if (readOnly) return <section className={styles.field} aria-labelledby={`${id}-label`}>
    <span id={`${id}-label`} className={styles.title}>{title}</span>
    {existingDocuments.length > 0 ? (
      <ul className={styles.files}>{existingDocuments.map(document => <li key={document.id}><span>{document.fileName}</span></li>)}</ul>
    ) : <p className={styles.hint}>Chưa có tệp đính kèm.</p>}
  </section>

  return <div className={styles.field}>
    <label id={`${id}-label`} htmlFor={`${id}-input`}>{title}</label>
    <input ref={input} id={`${id}-input`} type="file" accept="application/pdf,image/png,image/jpeg" className={styles.nativeInput} multiple={multiple} disabled={disabled} onChange={event => { onChange(multiple ? appendDocumentFiles(files, Array.from(event.target.files || [])) : Array.from(event.target.files || []).slice(0, 1)); event.target.value = "" }} />
    <Button id={id} type="button" variant="outlined" disabled={disabled} className={styles.picker} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} aria-labelledby={`${id}-label ${id}-action`} onClick={() => input.current?.click()}>
      <FileUploadOutlinedIcon aria-hidden="true" /><span id={`${id}-action`}>{label}</span><span className={styles.filename}>{files.length ? `${files.length} tệp được chọn` : existingDocuments.length ? `${existingDocuments.length} tệp đã tải lên được giữ lại` : "Chưa có tệp được chọn"}</span>
    </Button>
    <p className={styles.hint}>Chọn nhiều tệp hoặc chọn thêm ở lần tiếp theo. PDF, PNG, JPEG; tối đa 5 MiB/tệp và 20 tệp/hồ sơ.</p>
    {error && <p id={`${id}-error`} className={styles.error} role="alert">{error}</p>}
    {!!existingDocuments.length && <ul className={styles.files}>{existingDocuments.map(document => <li key={document.id}><span>{document.fileName} · Đã tải lên</span><IconButton type="button" disabled={disabled} onClick={() => onRemoveExisting(document.id)} aria-label={`Bỏ tệp ${document.fileName}`}><CloseIcon /></IconButton></li>)}</ul>}
    {!!files.length && <ul className={styles.files}>{files.map((file, index) => <li key={`${file.name}-${index}`}><span>{file.name}</span><IconButton type="button" disabled={disabled} onClick={() => onChange(files.filter((_, current) => current !== index))} aria-label={`Bỏ tệp ${file.name}`}><CloseIcon /></IconButton></li>)}</ul>}
  </div>
}
