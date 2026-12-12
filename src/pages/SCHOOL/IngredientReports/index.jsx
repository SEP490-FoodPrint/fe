import React, { useState, useEffect, useMemo, useCallback } from "react"
import {
  Alert,
  Box,
  Typography,
  Button,
  TextField,
  InputAdornment,
  CircularProgress,
  IconButton,
  Pagination,
} from "@mui/material"
import {
  CheckCircle2,
  Search,
  Download,
  BarChart3,
  RefreshCw,
  X,
} from "lucide-react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"
import IngredientOrderService from "src/services/IngredientOrderService"
import WarehouseService from "src/services/WarehouseService"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import notice from "src/components/Notice"
import { displayName } from "src/lib/displayName"
import { exportIngredientReportExcel } from "./exportExcel"
import {
  buildConsolidatedRows,
  buildDeliveryChartData,
  computeKpiStats,
  evaluateInventoryItem,
  filterDeliveriesByRange,
  formatQuantity,
  vnTodayStr,
} from "./reportMetrics"
import styles from "./IngredientReports.module.scss"

const PAGE_SIZE = 10

function DeliveryChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null
  const total = row.passed + row.pending + row.rejected
  return (
    <div className={styles.customTooltip}>
      <p className={styles.tooltipTitle}>Ngày {row.fullDate}</p>
      <p>
        Tổng phiếu: <strong>{total}</strong>
      </p>
      <p>
        Đạt chuẩn / Đã nhập: <strong>{row.passed}</strong>
      </p>
      {row.pending > 0 && (
        <p>
          Đang xử lý: <strong>{row.pending}</strong>
        </p>
      )}
      {row.rejected > 0 && (
        <p className={styles.tooltipDanger}>
          Không đạt: <strong>{row.rejected}</strong>
        </p>
      )}
    </div>
  )
}

export default function IngredientReports() {
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [deliveries, setDeliveries] = useState([])
  const [inventoryItems, setInventoryItems] = useState([])

  // Bộ lọc hiển thị
  const [timeFilter, setTimeFilter] = useState("ALL") // 'ALL' | 'MONTH' | 'WEEK'
  const [searchKeyword, setSearchKeyword] = useState("")
  const [typeFilter, setTypeFilter] = useState("ALL") // 'ALL' | 'FRESH' | 'DRY'
  const [alertOnly, setAlertOnly] = useState(false)
  const [page, setPage] = useState(1)

  const todayStr = useMemo(() => vnTodayStr(), [])

  const loadReportData = useCallback(async () => {
    setLoading(true)
    try {
      const [delivRes, invRes] = await Promise.all([
        IngredientOrderService.getDeliveries(),
        WarehouseService.getWarehouseInventory(),
      ])
      const deliveryList = Array.isArray(delivRes?.items)
        ? delivRes.items
        : Array.isArray(delivRes)
          ? delivRes
          : []
      setDeliveries(deliveryList)
      setInventoryItems(Array.isArray(invRes?.items) ? invRes.items : [])
    } catch (err) {
      console.error("Lỗi khi tải dữ liệu báo cáo:", err)
      notice({
        msg: "Không thể tải số liệu báo cáo nguyên liệu",
        isSuccess: false,
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadReportData()
  }, [loadReportData])

  const filteredDeliveries = useMemo(
    () => filterDeliveriesByRange(deliveries, timeFilter, todayStr),
    [deliveries, timeFilter, todayStr],
  )

  const evaluatedInventory = useMemo(
    () => inventoryItems.map(item => evaluateInventoryItem(item, todayStr)),
    [inventoryItems, todayStr],
  )

  const kpiStats = useMemo(
    () => computeKpiStats(filteredDeliveries, evaluatedInventory),
    [filteredDeliveries, evaluatedInventory],
  )

  const chartData = useMemo(
    () => buildDeliveryChartData(filteredDeliveries),
    [filteredDeliveries],
  )

  const consolidatedRows = useMemo(
    () =>
      buildConsolidatedRows(evaluatedInventory, filteredDeliveries, {
        searchKeyword,
        typeFilter,
        alertOnly,
      }),
    [evaluatedInventory, filteredDeliveries, searchKeyword, typeFilter, alertOnly],
  )

  const attentionCount = useMemo(
    () => evaluatedInventory.filter(it => it.needsAttention).length,
    [evaluatedInventory],
  )

  useEffect(() => {
    setPage(1)
  }, [searchKeyword, typeFilter, timeFilter, alertOnly])

  const totalItems = consolidatedRows.length
  const totalPages = Math.ceil(totalItems / PAGE_SIZE) || 1
  const paginatedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return consolidatedRows.slice(start, start + PAGE_SIZE)
  }, [consolidatedRows, page])

  const handleExportExcel = async () => {
    try {
      setExporting(true)
      await exportIngredientReportExcel({
        deliveries: filteredDeliveries,
        consolidatedRows,
      })
      notice({ msg: "Đã xuất báo cáo Excel", isSuccess: true })
    } catch (err) {
      console.error("Lỗi xuất Excel:", err)
      notice({
        msg: "Không xuất được Excel. Vui lòng thử lại.",
        isSuccess: false,
      })
    } finally {
      setExporting(false)
    }
  }

  if (loading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "65vh",
          width: "100%",
        }}
      >
        <FoodPrintLoading size="large" />
      </Box>
    )
  }

  return (
    <Box className={styles.container}>
      {/* 1. Tiêu đề, bộ lọc kỳ báo cáo & xuất Excel */}
      <Box className={styles.headerCard}>
        <Box className={styles.titleArea}>
          <Box className={styles.iconBadge}>
            <BarChart3 size={22} />
          </Box>
          <Box>
            <Typography variant="h6" className={styles.pageTitle}>
              Thống kê và Báo cáo Nguyên liệu
            </Typography>
            <Typography className={styles.pageSubtitle}>
              Theo dõi nhập hàng tươi sống, tiến độ giao nhận và tồn kho, hạn sử
              dụng đồ lưu kho
            </Typography>
          </Box>
        </Box>

        <Box className={styles.controlsArea}>
          <div className={styles.filterGroup}>
            <button
              type="button"
              className={`${styles.filterBtn} ${timeFilter === "ALL" ? styles.filterBtnActive : ""}`}
              onClick={() => setTimeFilter("ALL")}
            >
              Tất cả
            </button>
            <button
              type="button"
              className={`${styles.filterBtn} ${timeFilter === "MONTH" ? styles.filterBtnActive : ""}`}
              onClick={() => setTimeFilter("MONTH")}
            >
              Tháng này
            </button>
            <button
              type="button"
              className={`${styles.filterBtn} ${timeFilter === "WEEK" ? styles.filterBtnActive : ""}`}
              onClick={() => setTimeFilter("WEEK")}
            >
              7 ngày qua
            </button>
          </div>

          <Button
            variant="outlined"
            size="small"
            className={styles.refreshBtn}
            onClick={loadReportData}
            startIcon={<RefreshCw size={15} />}
          >
            Làm mới
          </Button>

          <Button
            variant="contained"
            className={styles.exportBtn}
            onClick={handleExportExcel}
            disabled={exporting}
            startIcon={
              exporting ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <Download size={16} />
              )
            }
          >
            {exporting ? "Đang xuất..." : "Xuất Excel (.xlsx)"}
          </Button>
        </Box>
      </Box>

      {/* 2. Cảnh báo an toàn kho & hạn dùng */}
      {attentionCount > 0 && (
        <Alert
          severity={kpiStats.expiredOrCriticalCount > 0 ? "error" : "warning"}
          action={
            <Button
              color="inherit"
              size="small"
              variant="outlined"
              onClick={() => {
                setTypeFilter("DRY")
                setAlertOnly(prev => !prev)
              }}
            >
              {alertOnly ? "Hiện tất cả" : `Xem ${attentionCount} mục cần chú ý`}
            </Button>
          }
        >
          <strong>Cảnh báo kho lưu trữ:</strong>{" "}
          {kpiStats.expiringOrExpiredCount > 0 && (
            <span>
              {kpiStats.expiringOrExpiredCount} nguyên liệu cận hạn hoặc hết hạn
              sử dụng
            </span>
          )}
          {kpiStats.expiringOrExpiredCount > 0 &&
            kpiStats.needOrderCount > 0 && <span> · </span>}
          {kpiStats.needOrderCount > 0 && (
            <span>
              {kpiStats.needOrderCount} nguyên liệu dưới ngưỡng tồn an toàn
            </span>
          )}
          .
        </Alert>
      )}

      {/* 3. 4 chỉ số vận hành nguyên liệu (không thống kê tiền) */}
      <Box className={styles.kpiGrid}>
        <Box className={styles.kpiCard}>
          <Box className={styles.kpiInfo}>
            <Typography className={styles.kpiLabel}>
              Phiếu giao nhận trong kỳ
            </Typography>
            <Typography className={styles.kpiValue}>
              {kpiStats.totalDeliveries} phiếu
            </Typography>
            <Typography className={styles.kpiSubtext}>
              {kpiStats.passedCount} đã nhập · {kpiStats.pendingCount} chờ/đang
              giao
            </Typography>
          </Box>
        </Box>

        <Box className={styles.kpiCard}>
          <Box className={styles.kpiInfo}>
            <Typography className={styles.kpiLabel}>
              Tỷ lệ nghiệm thu đạt chuẩn
            </Typography>
            <Typography
              className={styles.kpiValue}
              style={{ color: "#1e7e34" }}
            >
              {kpiStats.passRate !== null ? `${kpiStats.passRate}%` : "—"}
            </Typography>
            <Typography className={styles.kpiSubtextNeutral}>
              {kpiStats.decidedCount > 0
                ? `${kpiStats.passedCount}/${kpiStats.decidedCount} phiếu đạt${kpiStats.rejectedCount > 0 ? ` (${kpiStats.rejectedCount} không đạt)` : ""}`
                : "Chưa có phiếu đã kiểm nhận"}
            </Typography>
          </Box>
        </Box>

        <Box className={styles.kpiCard}>
          <Box className={styles.kpiInfo}>
            <Typography className={styles.kpiLabel}>
              Giao đúng giờ (Đợt 1 &amp; 2)
            </Typography>
            <Typography
              className={styles.kpiValue}
              style={{ color: "#2563eb" }}
            >
              {kpiStats.onTimeRate !== null ? `${kpiStats.onTimeRate}%` : "—"}
            </Typography>
            <Typography
              className={`${styles.kpiSubtext} ${styles.kpiSubtextBlue}`}
            >
              {kpiStats.checkedTimeCount > 0
                ? `${kpiStats.onTimeCount}/${kpiStats.checkedTimeCount} chuyến đúng giờ${kpiStats.lateCount > 0 ? ` (${kpiStats.lateCount} trễ)` : ""}`
                : "Chưa có chuyến Đợt 1 / Đợt 2 đã đến"}
            </Typography>
          </Box>
        </Box>

        <Box className={styles.kpiCard}>
          <Box className={styles.kpiInfo}>
            <Typography className={styles.kpiLabel}>
              Kho lưu trữ &amp; Hạn dùng
            </Typography>
            <Typography
              className={styles.kpiValue}
              style={{
                color:
                  kpiStats.expiredOrCriticalCount > 0 ? "#dc2626" : "#d97706",
              }}
            >
              {kpiStats.safeRate}% đủ dùng
            </Typography>
            <Typography
              className={`${styles.kpiSubtext} ${kpiStats.expiredOrCriticalCount > 0 ? styles.kpiSubtextDanger : styles.kpiSubtextAmber}`}
            >
              {kpiStats.expiringOrExpiredCount > 0
                ? `${kpiStats.expiringOrExpiredCount} NL cận hạn / hết hạn`
                : kpiStats.needOrderCount > 0
                  ? `${kpiStats.needOrderCount} NL cần nhập thêm`
                  : `${kpiStats.totalDry} mặt hàng đạt chuẩn`}
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* 4. Biểu đồ tình hình giao nhận & nghiệm thu theo ngày (dữ liệu thật) */}
      <Box className={styles.chartCard}>
        <Box className={styles.chartHeader}>
          <Box className={styles.chartTitleWrap}>
            <Typography className={styles.chartTitle}>
              Tình hình Giao nhận &amp; Nghiệm thu theo Ngày
            </Typography>
            <Typography className={styles.chartDesc}>
              Số lượng phiếu giao nhận theo ngày gần nhất có phát sinh trong kỳ
              lọc
            </Typography>
          </Box>
        </Box>

        {chartData.length === 0 ? (
          <Box className={styles.emptyChart}>
            Chưa có phiếu giao nhận nào trong khoảng thời gian đã chọn.
          </Box>
        ) : (
          <Box className={styles.chartBox}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 12, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#f1f5f9"
                />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#64748b" }}
                />
                <Tooltip content={<DeliveryChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                <Bar
                  dataKey="passed"
                  name="Đạt chuẩn / Đã nhập"
                  stackId="a"
                  fill="#1e7e34"
                  radius={[0, 0, 0, 0]}
                  barSize={28}
                />
                <Bar
                  dataKey="pending"
                  name="Chờ / Đang xử lý"
                  stackId="a"
                  fill="#94a3b8"
                  radius={[0, 0, 0, 0]}
                  barSize={28}
                />
                <Bar
                  dataKey="rejected"
                  name="Không đạt"
                  stackId="a"
                  fill="#dc2626"
                  radius={[4, 4, 0, 0]}
                  barSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        )}
      </Box>

      {/* 5. Bảng tổng hợp nguyên liệu, nhập kho & hạn sử dụng */}
      <Box className={styles.tableCard}>
        <Box className={styles.tableToolbar}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              flexWrap: "wrap",
            }}
          >
            <Typography className={styles.chartTitle}>
              Bảng Tổng Hợp Nguyên Liệu &amp; Kiểm Soát Hạn Dùng
            </Typography>
            <Typography variant="caption" sx={{ color: "#64748b" }}>
              ({consolidatedRows.length} mặt hàng)
            </Typography>
          </Box>

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              flexWrap: "wrap",
            }}
          >
            <div className={styles.typeTabs}>
              <button
                type="button"
                className={`${styles.typeTab} ${typeFilter === "ALL" ? styles.typeTabActive : ""}`}
                onClick={() => setTypeFilter("ALL")}
              >
                Tất cả
              </button>
              <button
                type="button"
                className={`${styles.typeTab} ${typeFilter === "FRESH" ? styles.typeTabActive : ""}`}
                onClick={() => setTypeFilter("FRESH")}
              >
                Tươi sống
              </button>
              <button
                type="button"
                className={`${styles.typeTab} ${typeFilter === "DRY" ? styles.typeTabActive : ""}`}
                onClick={() => setTypeFilter("DRY")}
              >
                Lưu kho
              </button>
            </div>

            {attentionCount > 0 && (
              <Button
                size="small"
                variant={alertOnly ? "contained" : "outlined"}
                color="warning"
                onClick={() => setAlertOnly(prev => !prev)}
              >
                Cần chú ý ({attentionCount})
              </Button>
            )}

            <TextField
              size="small"
              placeholder="Tìm tên nguyên liệu, mã, NCC..."
              value={searchKeyword}
              onChange={e => setSearchKeyword(e.target.value)}
              className={styles.searchField}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} color="#94a3b8" />
                    </InputAdornment>
                  ),
                  endAdornment: searchKeyword ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label="Xóa tìm kiếm"
                        onClick={() => setSearchKeyword("")}
                      >
                        <X size={14} />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                },
              }}
            />
          </Box>
        </Box>

        <Box className={styles.tableWrapper}>
          <table className={styles.reportTable}>
            <thead>
              <tr>
                <th>Nguyên liệu</th>
                <th>Phân loại</th>
                <th>Tổng nhập trong kỳ</th>
                <th>Tồn kho hiện tại</th>
                <th>Hạn dùng &amp; Mức tồn</th>
                <th>Nhà cung cấp</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyState}>
                    Không tìm thấy nguyên liệu phù hợp với điều kiện lọc.
                  </td>
                </tr>
              ) : (
                paginatedRows.map(row => (
                  <tr key={row.id}>
                    <td>
                      <strong style={{ color: "#1e293b" }}>
                        {displayName(row.name)}
                      </strong>
                      {row.code && row.code !== "--" && (
                        <span className={styles.codeMeta}>{row.code}</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={
                          row.type === "FRESH"
                            ? styles.badgeFresh
                            : styles.badgeDry
                        }
                      >
                        {row.typeLabel}
                      </span>
                    </td>
                    <td>
                      <strong>{formatQuantity(row.deliveredQty)}</strong>{" "}
                      {row.unit}
                    </td>
                    <td>
                      {row.type === "DRY" ? (
                        <div>
                          <strong>
                            {formatQuantity(row.currentStock)} {row.unit}
                          </strong>
                          {row.safetyStock > 0 && (
                            <span className={styles.safetyMeta}>
                              Ngưỡng an toàn: {formatQuantity(row.safetyStock)}{" "}
                              {row.unit}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className={styles.dailyUseText}>
                          Tiêu thụ trong ngày
                        </span>
                      )}
                    </td>
                    <td>
                      {row.type === "DRY" ? (
                        <div>
                          <div>
                            <span
                              className={
                                row.expiryType === "DANGER"
                                  ? styles.statusDanger
                                  : row.expiryType === "WARNING"
                                    ? styles.statusWarning
                                    : styles.statusSafe
                              }
                            >
                              {row.expiryLabel}
                            </span>
                          </div>
                          <div style={{ marginTop: 2, fontSize: "0.75rem" }}>
                            <span
                              className={
                                row.stockStatus === "DANGER"
                                  ? styles.statusDanger
                                  : row.stockStatus === "WARNING"
                                    ? styles.statusWarning
                                    : styles.statusSafe
                              }
                            >
                              {row.stockLabel}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <span className={styles.statusSafe}>
                          <CheckCircle2 size={13} /> {row.stockLabel}
                        </span>
                      )}
                    </td>
                    <td style={{ color: "#475569" }}>
                      {displayName(row.supplierName)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Box>

        {totalItems > PAGE_SIZE && (
          <Box className={styles.paginationWrapper}>
            <Typography variant="body2" className={styles.paginationInfo}>
              Hiển thị {(page - 1) * PAGE_SIZE + 1} -{" "}
              {Math.min(page * PAGE_SIZE, totalItems)} trên {totalItems} mặt
              hàng
            </Typography>
            <Pagination
              count={totalPages}
              page={page}
              onChange={(_, val) => setPage(val)}
              color="primary"
              shape="rounded"
              size="small"
            />
          </Box>
        )}
      </Box>
    </Box>
  )
}
