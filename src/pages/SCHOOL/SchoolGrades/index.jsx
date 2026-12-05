import React, { useEffect, useRef, useState } from "react"
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material"
import { Link } from "react-router-dom"
import ROUTER from "src/router/ROUTER"
import SchoolGradeService from "src/services/SchoolGradeService"
import notice from "src/components/Notice"
import { Layers } from "lucide-react"
import { PageTitleBar, listToolbarStyles as lt } from "src/components/ListToolbar"
import styles from "./SchoolGrades.module.scss"

export default function SchoolGrades() {
  const [items, setItems] = useState([])
  const [version, setVersion] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [dialog, setDialog] = useState(null)
  const [name, setName] = useState("")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState("")
  const busy = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError("")
    SchoolGradeService.list(controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) setItems(data)
      })
      .catch(failure => {
        if (!controller.signal.aborted) setError(failure.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [version])

  function open(mode, item) {
    setName(item?.name ?? "")
    setSaveError("")
    setDialog({ mode, item })
  }

  const deleting = dialog?.mode === "delete"
  // Khối còn lớp hoặc đã có thực đơn gán khối thì không xóa được (UC-53-1).
  const blockedByClasses = deleting && dialog.item.classCount > 0
  const blockedByMenus = deleting && !blockedByClasses && dialog.item.menuCount > 0
  const blocked = blockedByClasses || blockedByMenus

  async function save(event) {
    event.preventDefault()
    if (busy.current || blocked || (!deleting && !name.trim())) return
    busy.current = true
    setSaving(true)
    setSaveError("")
    try {
      const data = { name: name.trim() }
      if (deleting) await SchoolGradeService.remove(dialog.item.id)
      else if (dialog.item)
        await SchoolGradeService.update(dialog.item.id, data)
      else await SchoolGradeService.create(data)
      setDialog(null)
      setVersion(value => value + 1)
      notice({ msg: deleting ? "Đã xóa khối học" : "Đã lưu khối học" })
    } catch (failure) {
      setSaveError(failure.message)
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  return (
    <section className={styles.page} aria-labelledby="school-grade-title">
      <PageTitleBar
        icon={<Layers size={20} />}
        title={<span id="school-grade-title">Khối học</span>}
        actions={
          <Button variant="contained" disableElevation onClick={() => open("create")}>
            Thêm khối
          </Button>
        }
      />
      {loading && <LinearProgress aria-label="Đang tải khối học" />}
      {error && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              onClick={() => setVersion(value => value + 1)}
            >
              Thử lại
            </Button>
          }
        >
          {error}
        </Alert>
      )}
      {!loading && !error && (
        <TableContainer className={lt.tableWrap}>
          <Table aria-label="Danh sách khối học" className={lt.dataTable}>
            <TableHead>
              <TableRow>
                <TableCell>Tên khối</TableCell>
                <TableCell align="right">Số lớp</TableCell>
                <TableCell align="right">Thao tác</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map(item => (
                <TableRow key={item.id}>
                  <TableCell className={lt.strong}>{item.name}</TableCell>
                  <TableCell align="right" className={lt.num}>{item.classCount}</TableCell>
                  <TableCell align="right">
                    <div className={styles.actions}>
                      <Button
                        size="small"
                        aria-label={`Sửa ${item.name}`}
                        onClick={() => open("edit", item)}
                      >
                        Sửa
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        aria-label={`Xóa ${item.name}`}
                        onClick={() => open("delete", item)}
                      >
                        Xóa
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!items.length && (
                <TableRow>
                  <TableCell colSpan={3} align="center" className={lt.muted}>Chưa có khối học. Bấm “Thêm khối” để bắt đầu.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {dialog && (
        <Dialog
          open
          onClose={saving ? undefined : () => setDialog(null)}
          fullWidth
          maxWidth="xs"
          aria-labelledby="grade-dialog-title"
        >
          <form onSubmit={save}>
            <DialogTitle id="grade-dialog-title">
              {deleting
                ? "Xóa khối học"
                : dialog.item
                  ? "Sửa khối học"
                  : "Thêm khối học"}
            </DialogTitle>
            <DialogContent dividers className={styles.form}>
              {saveError && <Alert severity="error">{saveError}</Alert>}
              {deleting ? (
                blockedByMenus ? (
                  <Alert severity="warning">
                    Khối đã có thực đơn, không thể xóa.
                  </Alert>
                ) : blocked ? (
                  <Alert severity="warning">
                    Khối này còn {dialog.item.classCount} lớp liên kết. Hãy
                    chuyển hoặc bỏ gán khối trong{" "}
                    <Link
                      to={`${ROUTER.SCHOOL_CLASS_ASSIGNMENT}?gradeId=${dialog.item.id}`}
                    >
                      Lớp học &amp; GVCN
                    </Link>
                    .
                  </Alert>
                ) : (
                  <p>
                    Bạn muốn xóa khối <strong>{dialog.item.name}</strong>?
                  </p>
                )
              ) : (
                <TextField
                  required
                  label="Tên khối"
                  value={name}
                  disabled={saving}
                  onChange={event => setName(event.target.value)}
                  slotProps={{ htmlInput: { maxLength: 120 } }}
                />
              )}
            </DialogContent>
            <DialogActions>
              <Button disabled={saving} onClick={() => setDialog(null)}>
                {blocked ? "Đóng" : "Hủy"}
              </Button>
              {!blocked && (
                <Button
                  type="submit"
                  variant="contained"
                  color={deleting ? "error" : "primary"}
                  disabled={saving}
                >
                  {deleting ? "Xóa khối" : "Lưu"}
                </Button>
              )}
            </DialogActions>
          </form>
        </Dialog>
      )}
    </section>
  )
}
