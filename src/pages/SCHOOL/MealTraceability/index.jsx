import React, { useContext, useState, useEffect, useMemo } from "react"
import { useSearchParams, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Share2, Check, AlertCircle } from "lucide-react"
import styles from "./index.module.scss"
import { StoreContext } from "src/contexts"
import { ROLES } from "src/constants/roles"
import ROUTER from "src/router/ROUTER"
import { getDefaultRedirectByOrg } from "src/lib/utils"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import useSchoolMeals from "src/hooks/useSchoolMeals"
import useAutoVerification from "src/hooks/useAutoVerification"
import TraceabilityService from "src/services/TraceabilityService"

import TraceabilityHero from "./component/TraceabilityHero"
import TraceabilityBlockchainCard from "./component/TraceabilityBlockchainCard"
import TraceabilityVerificationSummary from "./component/TraceabilityVerificationSummary"
import {
  buildBlockchainSteps,
  buildVerificationSummary,
} from "./component/traceabilityBlockchainAdapter"

/**
 * Truy xuất chung một bữa của cả khối (mọi lớp trong khối). `dishId` trên URL
 * chọn sẵn món được bấm từ Chi tiết thực đơn; đổi món sẽ cập nhật URL.
 */
export default function MealTraceability() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { schoolCode } = useParams()
  const navigate = useNavigate()
  // BUG-04: "Quay lại" khi không có lịch sử: chỉ BGH vào được Truy xuất nguồn gốc; vai trò khác về màn mặc định,
  // khách về trang chủ (trước đây luôn về /school/traceability nên Bếp bị 403).
  const { loginStore, userStore } = useContext(StoreContext) || {}
  const currentUser = userStore?.user
  const fallbackPath = !loginStore?.isLoginContext
    ? ROUTER.DEFAULT
    : currentUser?.role === ROLES.SCHOOL_MANAGEMENT_BOARD
      ? ROUTER.SCHOOL_KITCHEN_TRACEABILITY
      : getDefaultRedirectByOrg(currentUser?.orgType)

  const gradeId = searchParams.get("gradeId")
  const dateParam = searchParams.get("date")
  const mealTypeParam = searchParams.get("mealType")
  const dishIdParam = searchParams.get("dishId")

  const [loading, setLoading] = useState(true)
  const [traceData, setTraceData] = useState(null)
  const [error, setError] = useState(null)
  const [toastMsg, setToastMsg] = useState("")
  // Trang công khai (có schoolCode) không đăng nhập: tên bữa lấy từ dữ liệu truy xuất.
  const { meals: schoolMeals } = useSchoolMeals({ enabled: !schoolCode })

  const showToast = msg => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(""), 3000)
  }

  const queryParams = useMemo(
    () => ({
      gradeId: gradeId || undefined,
      date: dateParam || undefined,
      mealType: mealTypeParam || undefined,
      schoolCode: schoolCode || undefined,
    }),
    [gradeId, dateParam, mealTypeParam, schoolCode],
  )

  useEffect(() => {
    let mounted = true
    const controller = new AbortController()
    const fetchTraceability = async () => {
      setLoading(true)
      setError(null)
      if (!queryParams.gradeId || !queryParams.date || !queryParams.mealType) {
        setError({
          title: "Thiếu thông tin tra cứu",
          message:
            "Thiếu khối, ngày hoặc bữa. Mở lại từ Chi tiết thực đơn.",
        })
        setTraceData(null)
        setLoading(false)
        return
      }
      try {
        const data = await TraceabilityService.getGradeMealTraceability(
          queryParams,
          controller.signal,
        )
        if (!mounted) return
        if (data && !data.isNotFound) {
          setTraceData(data)
        } else {
          setError({
            title: "Chưa có thông tin truy xuất",
            message:
              data?.message ||
              "Chưa có dữ liệu cho bữa này. Chọn ngày khác.",
          })
          setTraceData(null)
        }
      } catch (err) {
        if (!mounted || err?.name === "CanceledError") return
        setError({
          title: "Không thể tải dữ liệu truy xuất",
          message:
            err.response?.data?.message ||
            err.message ||
            "Không kết nối được máy chủ truy xuất nguồn gốc. Vui lòng thử lại sau.",
        })
        setTraceData(null)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    fetchTraceability()
    return () => {
      mounted = false
      controller.abort()
    }
  }, [queryParams])

  // Hiện dữ liệu trước, rồi tự kiểm chứng ngay: phụ huynh không phải biết bấm nút nào.
  const {
    data: viewData,
    state: verifyState,
    verifiedAt,
    retry: retryVerify,
  } = useAutoVerification(
    !loading && traceData ? queryParams : null,
    loading ? null : traceData,
  )

  const dishes = useMemo(
    () => (Array.isArray(viewData?.dishes) ? viewData.dishes : []),
    [viewData],
  )

  // Món đang xem: món trên URL nếu có trong bữa, không thì món đầu tiên.
  const activeDish = useMemo(
    () => dishes.find(d => d.dishId === dishIdParam) || dishes[0] || null,
    [dishes, dishIdParam],
  )

  const blockchainSteps = useMemo(
    () =>
      buildBlockchainSteps(viewData, activeDish, schoolMeals, {
        checked: verifyState === "done",
        checking: verifyState === "running",
      }),
    [viewData, activeDish, schoolMeals, verifyState],
  )

  const verificationSummary = useMemo(
    () =>
      buildVerificationSummary(viewData, {
        checked: verifyState === "done",
        checking: verifyState === "running",
        failed: verifyState === "failed",
        verifiedAt,
        dish: activeDish,
        dishes,
      }),
    [viewData, verifyState, verifiedAt, activeDish, dishes],
  )

  const handleSelectDish = dishId => {
    const next = new URLSearchParams(searchParams)
    next.set("dishId", dishId)
    setSearchParams(next)
  }

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href)
      showToast("Đã sao chép liên kết")
    } else {
      showToast("Không sao chép được. Hãy chép từ thanh địa chỉ.")
    }
  }

  if (loading) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.loadingBox}>
          <FoodPrintLoading />
          <p style={{ marginTop: "16px" }}>
            Đang tải thông tin truy xuất của khối...
          </p>
        </div>
      </div>
    )
  }

  if (error || !traceData) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.contentWrapper}>
          <div className={styles.errorBox}>
            <AlertCircle
              size={44}
              style={{
                margin: "0 auto 12px auto",
                color: "var(--color-warning)",
              }}
            />
            <h3>{error?.title || "Chưa có thông tin truy xuất"}</h3>
            <p
              style={{
                maxWidth: "540px",
                margin: "8px auto 24px auto",
                color: "var(--text-secondary)",
                lineHeight: 1.6,
              }}
            >
              {error?.message ||
                "Khối chưa có bữa ăn được phân bổ vào ngày và bữa đã chọn."}
            </p>
            <button
              type="button"
              className={styles.btnBack}
              onClick={() => {
                if (schoolCode) {
                  navigate(`/school/${schoolCode}/daily-menu`)
                } else if (window.history.length > 1) {
                  navigate(-1)
                } else {
                  navigate(fallbackPath)
                }
              }}
            >
              <ArrowLeft size={16} /> Quay lại thực đơn
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.pageContainer}>
      {toastMsg && (
        <div className={styles.toastNotice}>
          <Check size={18} color="var(--green-300)" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div className={styles.contentWrapper}>
        <div className={styles.topBarActions}>
          <button
            type="button"
            className={styles.btnBack}
            onClick={() => {
              if (schoolCode && window.history.length <= 1) {
                navigate(`/school/${schoolCode}/daily-menu`)
              } else {
                navigate(-1)
              }
            }}
          >
            <ArrowLeft size={16} /> Quay lại chi tiết thực đơn
          </button>

          <button
            type="button"
            className={styles.btnShare}
            onClick={handleShare}
          >
            <Share2 size={16} /> Chia sẻ liên kết
          </button>
        </div>

        {/* 1. Giới thiệu chung: trường, khối, ngày, bữa, món đang xem */}
        <TraceabilityHero
          data={viewData}
          activeDish={activeDish}
          schoolMeals={schoolMeals}
        />

        {/* 2. Tổng quan xác thực toàn chuỗi, tự kiểm chứng khi mở */}
        <TraceabilityVerificationSummary
          summary={verificationSummary}
          onRetry={retryVerify}
          onSelectDish={handleSelectDish}
        />

        {/* 3. Hành trình blockchain 5 chặng (gộp NCC xuất hàng & nguồn gốc nguyên liệu) */}
        <TraceabilityBlockchainCard
          steps={blockchainSteps}
          onNotify={showToast}
          publicView
        />
      </div>
    </div>
  )
}
