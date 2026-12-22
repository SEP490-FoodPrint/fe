import React, { useEffect, useRef } from "react"
import PropTypes from "prop-types"
import { Button, Dialog } from "@mui/material"
import { ChevronsDownUp, ChevronsUpDown, Filter, GitBranch, X } from "lucide-react"
import { OrgChartCanvas, TraceLegend, useChartViewport, ZoomControls } from "./TraceOrgChart"
import styles from "./TraceTreeFullscreen.module.scss"

/**
 * v2.1 (E20): Xem cây truy xuất toàn màn hình — phóng to, thu nhỏ, kéo, thu gọn/mở rộng nhánh,
 * thoát bằng nút hoặc Esc (Dialog của MUI đóng bằng Esc và trả focus về nút mở).
 */
function TraceTreeFullscreen({
  open,
  onClose,
  roots,
  marks,
  expandedPaths,
  onTogglePath,
  onExpandAll,
  onCollapseAll,
  flaggedOnly,
  canFilterFlagged,
  onToggleFlaggedOnly,
  activeSyncKey,
  onHoverEntity,
  onPinEntity,
}) {
  const viewport = useChartViewport({
    active: open,
    fitHeight: true,
    maxFitZoom: 1,
    wheelZoom: true,
    measureKey: `${open}-${expandedPaths.size}-${roots.length}-${flaggedOnly}`,
  })
  const fittedRef = useRef(false)
  const { fit, chartSize } = viewport

  // Vừa màn hình một lần sau khi mở (khi đã đo được kích thước sơ đồ).
  useEffect(() => {
    if (!open) {
      fittedRef.current = false
      return
    }
    if (fittedRef.current || chartSize.w === 0) return
    fittedRef.current = true
    fit()
  }, [open, chartSize.w, fit])

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen
      aria-labelledby="trace-fullscreen-title"
    >
      <div className={styles.shell}>
        <header className={styles.toolbar}>
          <div className={styles.titleGroup}>
            <GitBranch size={18} className={styles.titleIcon} aria-hidden="true" />
            <h2 id="trace-fullscreen-title" className={styles.title}>
              Cây truy xuất nguồn gốc
            </h2>
          </div>

          <div className={styles.actions}>
            <ZoomControls viewport={viewport} fitLabel="Vừa màn hình" />
            <Button
              type="button"
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<ChevronsUpDown size={15} aria-hidden="true" />}
              onClick={onExpandAll}
            >
              Mở rộng tất cả
            </Button>
            <Button
              type="button"
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<ChevronsDownUp size={15} aria-hidden="true" />}
              onClick={onCollapseAll}
            >
              Thu gọn tất cả
            </Button>
            {canFilterFlagged ? (
              <Button
                type="button"
                size="small"
                variant={flaggedOnly ? "contained" : "outlined"}
                color={flaggedOnly ? "error" : "inherit"}
                startIcon={<Filter size={14} aria-hidden="true" />}
                aria-pressed={flaggedOnly}
                onClick={onToggleFlaggedOnly}
              >
                Chỉ nhánh nguyên nhân
              </Button>
            ) : null}
            <Button
              type="button"
              size="small"
              variant="contained"
              color="primary"
              startIcon={<X size={15} aria-hidden="true" />}
              onClick={onClose}
              aria-label="Thoát toàn màn hình (Esc)"
            >
              Thoát
            </Button>
          </div>
          <TraceLegend marks={marks} />
        </header>

        <div className={styles.body}>
          {roots.length === 0 ? (
            <p className={styles.empty}>Chưa có dữ liệu truy xuất.</p>
          ) : (
            <OrgChartCanvas
              roots={roots}
              viewport={viewport}
              expandedPaths={expandedPaths}
              onTogglePath={onTogglePath}
              activeSyncKey={activeSyncKey}
              onHoverEntity={onHoverEntity}
              onPinEntity={onPinEntity}
              ariaLabel="Sơ đồ cây truy xuất toàn màn hình"
              className={styles.viewport}
            />
          )}
        </div>

      </div>
    </Dialog>
  )
}

TraceTreeFullscreen.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  roots: PropTypes.array.isRequired,
  marks: PropTypes.object.isRequired,
  expandedPaths: PropTypes.instanceOf(Set).isRequired,
  onTogglePath: PropTypes.func.isRequired,
  onExpandAll: PropTypes.func.isRequired,
  onCollapseAll: PropTypes.func.isRequired,
  flaggedOnly: PropTypes.bool,
  canFilterFlagged: PropTypes.bool,
  onToggleFlaggedOnly: PropTypes.func.isRequired,
  activeSyncKey: PropTypes.string,
  onHoverEntity: PropTypes.func.isRequired,
  onPinEntity: PropTypes.func.isRequired,
}

export default TraceTreeFullscreen
