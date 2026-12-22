import React, { useEffect, useRef } from "react"
import PropTypes from "prop-types"
import { Button, Dialog, Tab, Tabs } from "@mui/material"
import { ChevronsDownUp, ChevronsUpDown, GitBranch, X } from "lucide-react"
import { OrgChartCanvas, TraceLegend, useChartViewport, ZoomControls } from "./TraceOrgChart"
import styles from "./TraceTreeFullscreen.module.scss"

/**
 * v2.1 (E20): Xem cây truy xuất toàn màn hình — phóng to, thu nhỏ, kéo, thu gọn/mở rộng nhánh,
 * thoát bằng nút hoặc Esc (Dialog của MUI đóng bằng Esc và trả focus về nút mở).
 */
function TraceTreeFullscreen({
  open,
  onClose,
  tabs,
  activeTab,
  onTabChange,
  roots,
  emptyText,
  marks,
  expandedPaths,
  onTogglePath,
  onExpandAll,
  onCollapseAll,
  activeSyncKey,
  onHoverEntity,
  onPinEntity,
}) {
  const viewport = useChartViewport({
    active: open,
    fitHeight: true,
    maxFitZoom: 1,
    wheelZoom: true,
    measureKey: `${open}-${activeTab}-${expandedPaths.size}-${roots.length}`,
  })
  const hasTabs = tabs.length > 0
  const fittedTabRef = useRef("")
  const { fit, chartSize } = viewport

  // Vừa màn hình một lần sau khi mở hoặc đổi tab (khi đã đo được kích thước sơ đồ).
  useEffect(() => {
    if (!open) {
      fittedTabRef.current = ""
      return
    }
    if (fittedTabRef.current === activeTab || chartSize.w === 0) return
    fittedTabRef.current = activeTab
    fit()
  }, [open, activeTab, chartSize.w, fit])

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

        {hasTabs ? (
          <Tabs
            value={activeTab}
            onChange={(_, next) => onTabChange(next)}
            className={styles.tabs}
            aria-label="Loại cây truy xuất"
          >
            {tabs.map(tab => (
              <Tab
                key={tab.value}
                value={tab.value}
                label={tab.label}
                id={`trace-fullscreen-tab-${tab.value}`}
                aria-controls="trace-fullscreen-panel"
              />
            ))}
          </Tabs>
        ) : null}

        <div
          className={styles.body}
          role={hasTabs ? "tabpanel" : undefined}
          id="trace-fullscreen-panel"
          aria-labelledby={hasTabs ? `trace-fullscreen-tab-${activeTab}` : undefined}
        >
          {roots.length === 0 ? (
            <p className={styles.empty}>{emptyText}</p>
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
  tabs: PropTypes.array.isRequired,
  activeTab: PropTypes.string.isRequired,
  onTabChange: PropTypes.func.isRequired,
  roots: PropTypes.array.isRequired,
  emptyText: PropTypes.string.isRequired,
  marks: PropTypes.object.isRequired,
  expandedPaths: PropTypes.instanceOf(Set).isRequired,
  onTogglePath: PropTypes.func.isRequired,
  onExpandAll: PropTypes.func.isRequired,
  onCollapseAll: PropTypes.func.isRequired,
  activeSyncKey: PropTypes.string,
  onHoverEntity: PropTypes.func.isRequired,
  onPinEntity: PropTypes.func.isRequired,
}

export default TraceTreeFullscreen
