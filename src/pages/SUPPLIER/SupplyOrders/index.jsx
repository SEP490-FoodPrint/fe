import MealOverdueBanner from "src/components/MealOverdueBanner";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import ROUTER from "src/router/ROUTER"
import { Button } from "@mui/material"
import { RefreshOutlined } from "@mui/icons-material"
import notice from "src/components/Notice"
import SupplierDeliveryService, {
  DELIVERY_SOURCE_TYPE,
  extractApiError as extractDeliveryApiError,
  generateIdempotencyKey,
  ORDER_CREATION_STAGE,
  buildArrivalIso,
} from "src/services/SupplierDeliveryService"
import SupplierOrderService, {
  extractApiError,
  SUPPLY_ORDER_STATUS,
} from "src/services/SupplierOrderService"
import OrderDetailView from "./component/OrderDetailView"
import OrderFilterBar from "./component/OrderFilterBar"
import OrderListView from "./component/OrderListView"
import WeeklyOrdersPanel from "./component/WeeklyOrdersPanel"
import styles from "./SupplyOrders.module.scss"

const DEFAULT_PAGE_SIZE = 20

function SupplyOrders() {
  const { id } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const urlReplacesDeliveryId = searchParams.get("replacesDeliveryId") || ""
  const navigate = useNavigate()
  const isDetailView = Boolean(id)

  const [orders, setOrders] = useState([])
  const [pagination, setPagination] = useState({
    page: 1,
    limit: DEFAULT_PAGE_SIZE,
    hasNext: false,
  })
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [searchQuery, setSearchQuery] = useState("")
  const [loadingList, setLoadingList] = useState(false)
  const [listError, setListError] = useState(null)

  const [detailOrder, setDetailOrder] = useState(null)
  const [replacesDelivery, setReplacesDelivery] = useState(null)
  const [loadingReplaces, setLoadingReplaces] = useState(false)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [detailError, setDetailError] = useState(null)

  const [fulfillmentStage, setFulfillmentStage] = useState(
    ORDER_CREATION_STAGE.INGREDIENTS,
  )
  const [accepting, setAccepting] = useState(false)
  const [acceptError, setAcceptError] = useState("")
  const [createdDelivery, setCreatedDelivery] = useState(null)
  const [pendingDispatchDelivery, setPendingDispatchDelivery] = useState(null)
  const [reloadTick, setReloadTick] = useState(0)
  // Đợt 2 nấu riêng (TASK-10 v8): chuyến đã khai báo lô, đang ở bước lưu mẫu / vận chuyển.
  const [sampleDelivery, setSampleDelivery] = useState(null)
  const [sampleBusy, setSampleBusy] = useState(false)
  const [sampleError, setSampleError] = useState("")
  const [sampleTick, setSampleTick] = useState(0)
  const deliveryIdempotencyKeyRef = useRef(generateIdempotencyKey())

  const rotateDeliveryKey = useCallback(() => {
    deliveryIdempotencyKeyRef.current = generateIdempotencyKey()
  }, [])

  const refreshCurrent = useCallback(() => {
    setReloadTick(prev => prev + 1)
  }, [])

  useEffect(() => {
    if (isDetailView) return undefined
    const controller = new AbortController()
    setLoadingList(true)
    setListError(null)

    SupplierOrderService.list({
      page: pagination.page,
      limit: pagination.limit,
      status: statusFilter,
      signal: controller.signal,
    })
      .then(result => {
        if (controller.signal.aborted) return
        setOrders(result.items)
        setPagination(result.pagination)
      })
      .catch(error => {
        if (error?.name === "CanceledError" || controller.signal.aborted) return
        setListError(
          extractApiError(
            error,
            "Không thể tải danh sách đơn hàng từ nhà trường.",
          ),
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingList(false)
        }
      })

    return () => controller.abort()
  }, [isDetailView, pagination.page, pagination.limit, statusFilter, reloadTick])

  useEffect(() => {
    setCreatedDelivery(null)
    setPendingDispatchDelivery(null)
    setFulfillmentStage(ORDER_CREATION_STAGE.INGREDIENTS)
    setAcceptError("")
    rotateDeliveryKey()
  }, [id, rotateDeliveryKey])

  useEffect(() => {
    if (!isDetailView || !id) {
      setDetailOrder(null)
      setDetailError(null)
      setAcceptError("")
      return undefined
    }

    const controller = new AbortController()
    setLoadingDetail(true)
    setDetailError(null)

    SupplierOrderService.getById(id, { signal: controller.signal })
      .then(result => {
        if (controller.signal.aborted) return
        setDetailOrder(result)
      })
      .catch(error => {
        if (error?.name === "CanceledError" || controller.signal.aborted) return
        setDetailOrder(null)
        setDetailError(
          extractApiError(error, "Không thể tải thông tin chi tiết đơn hàng."),
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingDetail(false)
        }
      })

    return () => controller.abort()
  }, [isDetailView, id, reloadTick])

  const effectiveReplacesDeliveryId =
    urlReplacesDeliveryId || detailOrder?.pendingRedeliveryId || ""

  useEffect(() => {
    if (!isDetailView || !effectiveReplacesDeliveryId) {
      setReplacesDelivery(null)
      setLoadingReplaces(false)
      return undefined
    }
    const controller = new AbortController()
    setLoadingReplaces(true)
    SupplierDeliveryService.getById(effectiveReplacesDeliveryId, {
      signal: controller.signal,
    })
      .then(result => {
        if (!controller.signal.aborted) setReplacesDelivery(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setReplacesDelivery(null)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingReplaces(false)
      })
    return () => controller.abort()
  }, [isDetailView, effectiveReplacesDeliveryId])

  const sampleDeliveryId =
    detailOrder?.id === id && detailOrder?.requiresSampleStep && !effectiveReplacesDeliveryId
      ? detailOrder.orderProgress?.deliveryId || null
      : null
  useEffect(() => {
    if (!sampleDeliveryId) {
      setSampleDelivery(null)
      return undefined
    }
    const controller = new AbortController()
    SupplierDeliveryService.getById(sampleDeliveryId, {
      signal: controller.signal,
    })
      .then(result => {
        if (!controller.signal.aborted) setSampleDelivery(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setSampleDelivery(null)
      })
    return () => controller.abort()
  }, [sampleDeliveryId, sampleTick])

  const handleReloadSample = () => {
    setSampleError("")
    setSampleTick(prev => prev + 1)
  }

  const handleDispatchSample = async ({ expectedArrivalLocal, vehiclePlate, driverName, driverPhone }) => {
    if (!sampleDelivery?.id || sampleBusy) return
    setSampleBusy(true)
    setSampleError("")
    try {
      const delivery = await SupplierDeliveryService.dispatch(sampleDelivery.id, {
        // Giờ giao xong do BGH cấu hình thì dùng giờ đó; BE cũng tự áp giờ này.
        expectedArrivalAt: sampleDelivery.dispatchDueAt || buildArrivalIso(expectedArrivalLocal),
        vehiclePlate,
        driverName,
        driverPhone,
      })
      setCreatedDelivery({
        id: delivery.id,
        deliveryNo: delivery.deliveryNo,
        supplyRequestId: detailOrder?.id,
      })
      notice({
        msg: `Đơn giao ${delivery.deliveryNo || ""} đã chuyển sang Đang giao hàng.`,
        isSuccess: true,
      })
      setSampleTick(prev => prev + 1)
      setReloadTick(prev => prev + 1)
    } catch (error) {
      setSampleError(
        extractDeliveryApiError(
          error,
          "Không thể cập nhật thông tin vận chuyển. Vui lòng thử lại.",
        ).message,
      )
    } finally {
      setSampleBusy(false)
    }
  }

  const filteredOrders = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase()
    if (!keyword) return orders
    return orders.filter(order => {
      const code = String(order.requestNo || "").toLowerCase()
      const school = String(order.schoolName || "").toLowerCase()
      return code.includes(keyword) || school.includes(keyword)
    })
  }, [orders, searchQuery])

  const pendingOnPageCount = useMemo(
    () => orders.filter(order => order.status === SUPPLY_ORDER_STATUS.SENT).length,
    [orders],
  )

  const handleStatusChange = nextStatus => {
    setStatusFilter(nextStatus)
    setPagination(prev => ({ ...prev, page: 1 }))
  }

  const handleResetFilters = () => {
    setSearchQuery("")
    setStatusFilter("ALL")
    setPagination(prev => ({ ...prev, page: 1 }))
  }

  const handlePageChange = nextPage => {
    if (nextPage < 1 || nextPage === pagination.page) return
    setPagination(prev => ({ ...prev, page: nextPage }))
  }

  const handleAcceptOrder = async () => {
    if (!detailOrder?.id || accepting) return
    if (detailOrder.status !== SUPPLY_ORDER_STATUS.SENT) return
    setAccepting(true)
    setAcceptError("")

    const orderId = detailOrder.id
    try {
      const accepted = await SupplierOrderService.accept(orderId)
      setDetailOrder(prev =>
        prev
          ? {
              ...prev,
              status: accepted.status || SUPPLY_ORDER_STATUS.ACCEPTED,
              acceptedByUserId: accepted.acceptedByUserId,
              acceptedAt: accepted.acceptedAt,
            }
          : prev,
      )
      setFulfillmentStage(ORDER_CREATION_STAGE.INGREDIENTS)
      rotateDeliveryKey()
      notice({
        msg: `Đã nhận đơn ${detailOrder.requestNo || "hàng"}`,
        isSuccess: true,
      })
    } catch (error) {
      const apiErr = extractApiError(
        error,
        "Không thể tiếp nhận đơn hàng. Vui lòng thử lại.",
      )
      setAcceptError(apiErr.message)
    } finally {
      setAccepting(false)
    }
  }

  const handleChangeFulfillmentStage = nextStage => {
    setAcceptError("")
    setFulfillmentStage(nextStage)
  }

  const handleSubmitDelivery = async ({
    sources = [],
    expectedArrivalLocal = "",
    allowFutureDate = false,
    dispatchDueAt = null,
    vehiclePlate = "",
    driverName = "",
    driverPhone = "",
    note = "",
  } = {}) => {
    if (!detailOrder?.id || accepting) return
    setAccepting(true)
    setAcceptError("")

    const orderId = detailOrder.id
    try {
      let activeDraft =
        pendingDispatchDelivery &&
        pendingDispatchDelivery.supplyRequestId === orderId
          ? pendingDispatchDelivery
          : null

      if (!activeDraft) {
        activeDraft = await SupplierDeliveryService.create(
          {
            sourceType: DELIVERY_SOURCE_TYPE.REQUEST,
            supplyRequestId: orderId,
            ...(effectiveReplacesDeliveryId
              ? { replacesDeliveryId: effectiveReplacesDeliveryId }
              : {}),
            sources,
            note,
          },
          deliveryIdempotencyKeyRef.current,
        )
        setPendingDispatchDelivery(activeDraft)
      }

      const clearRedeliveryQuery = () => {
        setReplacesDelivery(null)
        setDetailOrder(prev => (prev ? { ...prev, pendingRedeliveryId: null } : prev))
        if (searchParams.has("replacesDeliveryId")) {
          const next = new URLSearchParams(searchParams)
          next.delete("replacesDeliveryId")
          setSearchParams(next, { replace: true })
        }
      }

      if (activeDraft.preparationStage && (!expectedArrivalLocal || activeDraft.preparationStage !== "READY_TO_DISPATCH")) {
        // Đợt 2 nấu riêng: ở lại trang đơn, sang bước 3 (xác nhận bổ sung lưu mẫu).
        if (detailOrder.requiresSampleStep) {
          setPendingDispatchDelivery(null)
          clearRedeliveryQuery()
          // Hiện ngay bước lưu mẫu bằng phiếu vừa tạo; tải lại đơn sẽ lấy bản mới nhất.
          setSampleDelivery(activeDraft)
          rotateDeliveryKey()
          notice({
            msg: `Đã khai báo lô ${activeDraft.deliveryNo || ""}. Chờ lập mẻ để biết lượng cần bổ sung lưu mẫu.`,
            isSuccess: true,
          })
          setReloadTick(prev => prev + 1)
          return
        }
        navigate(ROUTER.SUPPLIER_DELIVERY_DETAIL.replace(":id", encodeURIComponent(activeDraft.id)))
        return
      }

      // Giờ giao xong do BGH cấu hình thì dùng giờ đó; BE cũng tự áp giờ này.
      const expectedArrivalAt = dispatchDueAt || buildArrivalIso(expectedArrivalLocal, { allowFutureDate })
      const delivery = await SupplierDeliveryService.dispatch(activeDraft.id, {
        expectedArrivalAt,
        vehiclePlate,
        driverName,
        driverPhone,
      })

      setPendingDispatchDelivery(null)
      clearRedeliveryQuery()
      setCreatedDelivery({
        id: delivery.id,
        deliveryNo: delivery.deliveryNo,
        supplyRequestId: orderId,
      })
      setDetailOrder(prev =>
        prev
          ? {
              ...prev,
              status: SUPPLY_ORDER_STATUS.IN_PROGRESS,
              pendingRedeliveryId: null,
            }
          : prev,
      )
      notice({
        msg: `Đã tạo đơn giao ${delivery.deliveryNo || ""}`,
        isSuccess: true,
      })
      setReloadTick(prev => prev + 1)
    } catch (error) {
      const deliveryErr = extractDeliveryApiError(
        error,
        "Không thể tạo đơn giao hàng từ yêu cầu này. Vui lòng thử lại.",
      )
      if (
        !pendingDispatchDelivery &&
        deliveryErr.status === 409 &&
        String(deliveryErr.message || "").includes("Idempotency-Key")
      ) {
        rotateDeliveryKey()
      }
      setAcceptError(deliveryErr.message)
    } finally {
      setAccepting(false)
    }
  }

  if (isDetailView) {
    return (
      <>
        <MealOverdueBanner key={id} step={1} />
        <OrderDetailView
          order={detailOrder}
          replacesDelivery={replacesDelivery}
          replacesDeliveryId={effectiveReplacesDeliveryId}
          loadingReplaces={loadingReplaces}
          createdDelivery={createdDelivery}
          pendingDispatchDelivery={pendingDispatchDelivery}
          fulfillmentStage={fulfillmentStage}
          loading={loadingDetail}
          error={detailError}
          accepting={accepting}
          acceptError={acceptError}
          onRetry={refreshCurrent}
          onAcceptOrder={handleAcceptOrder}
          onChangeFulfillmentStage={handleChangeFulfillmentStage}
          onSubmitDelivery={handleSubmitDelivery}
          onDraftChange={rotateDeliveryKey}
          sampleDelivery={sampleDelivery}
          sampleBusy={sampleBusy}
          sampleError={sampleError}
          onReloadSample={handleReloadSample}
          onDispatchSample={handleDispatchSample}
        />
      </>
    )
  }

  return (
    <div className={styles.supplyOrdersPage}>
      <MealOverdueBanner step={1} />
      <header className={styles.pageHeader}>
        <div className={styles.headingGroup}>
          <h1 className={styles.pageTitle}>Đơn hàng từ nhà trường</h1>
        </div>

        <Button
          type="button"
          variant="outlined"
          color="primary"
          className={styles.refreshBtn}
          disabled={loadingList}
          startIcon={<RefreshOutlined className={styles.btnIcon} />}
          onClick={refreshCurrent}
        >
          Làm mới
        </Button>
      </header>

      <WeeklyOrdersPanel reloadTick={reloadTick} />

      <section className={styles.surface} aria-label="Danh sách đơn hàng cung ứng">
        <OrderFilterBar
          statusFilter={statusFilter}
          onStatusChange={handleStatusChange}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          pendingCount={pendingOnPageCount}
          visibleCount={filteredOrders.length}
          totalLoadedCount={orders.length}
        />

        {listError ? (
          <div className={styles.errorState}>
            <p className={styles.errorTitle}>
              {listError.status === 403
                ? "Bạn không có quyền xem đơn hàng cung ứng"
                : "Không thể tải danh sách đơn hàng"}
            </p>
            <p className={styles.errorDesc}>{listError.message}</p>
            {listError.status !== 403 && (
              <Button
                type="button"
                variant="contained"
                color="primary"
                onClick={refreshCurrent}
              >
                Thử lại
              </Button>
            )}
          </div>
        ) : (
          <OrderListView
            orders={filteredOrders}
            pageTotalCount={orders.length}
            loading={loadingList}
            hasActiveFilters={
              statusFilter !== "ALL" || searchQuery.trim().length > 0
            }
            pagination={pagination}
            onResetFilters={handleResetFilters}
            onPageChange={handlePageChange}
          />
        )}
      </section>
    </div>
  )
}

export default SupplyOrders
