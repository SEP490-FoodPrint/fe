import React, { useState, useEffect, useMemo, useCallback } from "react"
import { Box, Typography } from "@mui/material"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import InlineError from "src/components/InlineError"
import IngredientOrderService from "src/services/IngredientOrderService"
import { matchesHandlingFilter } from "src/lib/ingredientHandling"

import CatalogHeader from "./component/CatalogHeader"
import CatalogStatsRail from "./component/CatalogStatsRail"
import CatalogFilterStrip from "./component/CatalogFilterStrip"
import CatalogTable from "./component/CatalogTable"
import CatalogPagination from "./component/CatalogPagination"

import StockAlertPanel from "src/components/StockAlertPanel"
import TerminationNotices from "src/components/ContractTermination/TerminationNotices"
import { ToolbarRow } from "src/components/ListToolbar"
import styles from "./index.module.scss"

const PAGE_SIZE = 10

export default function IngredientCatalog() {
  const [catalog, setCatalog] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")

  // Filter state
  const [filters, setFilters] = useState({
    search: "",
    handlingType: "all",
    supplierId: "all",
  })

  // Pagination state
  const [page, setPage] = useState(1)

  // Fetch dữ liệu từ service
  const fetchData = useCallback(async () => {
    setLoading(true)
    setLoadError("")
    try {
      const [catalogRes, suppliersRes] = await Promise.all([
        IngredientOrderService.getMasterIngredientCatalog(),
        IngredientOrderService.getSuppliers(),
      ])
      if (Array.isArray(catalogRes?.items)) setCatalog(catalogRes.items)
      if (Array.isArray(suppliersRes?.items)) setSuppliers(suppliersRes.items)
    } catch (err) {
      // Không để danh mục rỗng âm thầm: báo lỗi và cho thử lại.
      setLoadError(err?.message || "Không tải được danh mục nguyên liệu. Vui lòng thử lại.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Thống kê cho thẻ stats
  const stats = useMemo(() => {
    return {
      total: catalog.length,
      directUse: catalog.filter(it => it.handlingType === "DIRECT_USE").length,
      dryStock: catalog.filter(it => it.handlingType === "DRY_STOCK").length,
      seasoning: catalog.filter(it => matchesHandlingFilter(it, "DRY_STOCK:SEASONING")).length,
      dryGoods: catalog.filter(it => matchesHandlingFilter(it, "DRY_STOCK:DRY_GOODS")).length,
      suppliersCount: suppliers.length,
    }
  }, [catalog, suppliers])

  // Lọc dữ liệu
  const filteredCatalog = useMemo(() => {
    const kw = filters.search.trim().toLowerCase()
    return catalog.filter(it => {
      const matchSearch =
        !kw ||
        String(it.name || "").toLowerCase().includes(kw) ||
        String(it.category || "").toLowerCase().includes(kw) ||
        String(it.supplierName || "").toLowerCase().includes(kw)

      const matchHandling = matchesHandlingFilter(it, filters.handlingType)

      const matchSupplier =
        filters.supplierId === "all" || it.supplierId === filters.supplierId

      return matchSearch && matchHandling && matchSupplier
    })
  }, [catalog, filters])

  // Phân trang
  const totalPages = Math.ceil(filteredCatalog.length / PAGE_SIZE) || 1
  const paginatedCatalog = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredCatalog.slice(start, start + PAGE_SIZE)
  }, [filteredCatalog, page])

  useEffect(() => {
    if (page > totalPages) {
      setPage(Math.max(1, totalPages))
    }
  }, [page, totalPages])

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value }))
    setPage(1)
  }

  return (
    <Box className={styles.pageContainer}>
      {/* Cảnh báo NCC sắp/đã chấm dứt hợp đồng */}
      <TerminationNotices />

      {/* 1. Tiêu đề */}
      <CatalogHeader suppliersCount={stats.suppliersCount || 0} />

      {/* Cảnh báo đồ lưu kho cần nhập thêm */}
      <StockAlertPanel />

      {/* 2. Một hàng lọc: phân loại kho (kèm số) bên trái; tìm kiếm, NCC bên phải */}
      <ToolbarRow
        divider
        left={
          <CatalogStatsRail
            stats={stats}
            activeFilter={filters.handlingType}
            onFilterHandlingType={val => handleFilterChange("handlingType", val)}
          />
        }
        right={
          <CatalogFilterStrip
            filters={filters}
            onFilterChange={handleFilterChange}
            suppliers={suppliers}
          />
        }
      />

      {!loading && <InlineError messages={loadError} onRetry={fetchData} />}

      {/* 4. Bảng danh mục hoặc Trạng thái tải dữ liệu */}
      {loading ? (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            py: 10,
            gap: 2,
            bgcolor: "#ffffff",
            borderRadius: 3,
            border: "1px solid #e2e8f0",
            my: 2,
          }}
        >
          <FoodPrintLoading size="large" />
          <Typography
            variant="body2"
            sx={{ color: "#64748b", fontWeight: 500 }}
          >
            Đang tải danh mục nguyên liệu thực phẩm...
          </Typography>
        </Box>
      ) : (
        <>
          <CatalogTable catalog={paginatedCatalog} />

          {/* 5. Phân trang */}
          <CatalogPagination
            page={page}
            count={totalPages}
            totalItems={filteredCatalog.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </>
      )}
    </Box>
  )
}
