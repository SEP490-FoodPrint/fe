import React, { useState, useEffect, useMemo, useRef } from "react"
import { useSearchParams, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Share2, Check, AlertCircle } from "lucide-react"
import styles from "./index.module.scss"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import useSchoolMeals from "src/hooks/useSchoolMeals"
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
  const [searchParams] = useSearchParams()
  const { schoolCode } = useParams()
  const navigate = useNavigate()

  const gradeId = searchParams.get("gradeId")
  const dateParam = searchParams.get("date")
  const mealTypeParam = searchParams.get("mealType")
  const dishIdParam = searchParams.get("dishId")

  const [loading, setLoading] = useState(true)
  const [traceData, setTraceData] = useState(null)
  const [error, setError] = useState(null)
  const [toastMsg, setToastMsg] = useState("")
  // Đã kiểm chứng trực tiếp với blockchain trong lượt xem này chưa (verify=true).
  const [verified, setVerified] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [verifyCooldown, setVerifyCooldown] = useState(false)
  const cooldownTimerRef = useRef(null)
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

    setVerified(false)
    fetchTraceability()
    return () => {
      mounted = false
      controller.abort()
    }
  }, [queryParams])

  useEffect(
    () => () => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current)
    },
    [],
  )

  /**
   * Gọi lại chính API đang dùng với `verify=true`: BE đối chiếu từng bằng
   * chứng với blockchain. Không gọi RPC từ trình duyệt, không cần ví. Nút bị
   * khóa 30 giây sau khi có kết quả để tránh bấm dồn dập.
   */
  const handleVerify = async () => {
    if (verifying || verifyCooldown) return
    setVerifying(true)
    try {
      const data = await TraceabilityService.verifyGradeMealTraceability(
        queryParams,
      )
      if (data && !data.isNotFound) {
        setTraceData(data)
        setVerified(true)
      } else {
        showToast("Chưa thể kiểm chứng. Vui lòng thử lại sau.")
      }
      setVerifyCooldown(true)
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current)
      cooldownTimerRef.current = setTimeout(
        () => setVerifyCooldown(false),
        30000,
      )
    } catch {
      showToast("Chưa thể kiểm chứng với blockchain. Vui lòng thử lại sau.")
    } finally {
      setVerifying(false)
    }
  }

  const dishes = useMemo(
    () => (Array.isArray(traceData?.dishes) ? traceData.dishes : []),
    [traceData],
  )

  // Món đang xem: món trên URL nếu có trong bữa, không thì món đầu tiên.
  const activeDish = useMemo(
    () => dishes.find(d => d.dishId === dishIdParam) || dishes[0] || null,
    [dishes, dishIdParam],
  )

  const blockchainSteps = useMemo(
    () =>
      buildBlockchainSteps(traceData, activeDish, schoolMeals, {
        checked: verified,
      }),
    [traceData, activeDish, schoolMeals, verified],
  )

  const verificationSummary = useMemo(
    () => buildVerificationSummary(traceData, { checked: verified }),
    [traceData, verified],
  )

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
              onClick={() => navigate(-1)}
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
            onClick={() => navigate(-1)}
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
          data={traceData}
          activeDish={activeDish}
          schoolMeals={schoolMeals}
        />

        {/* 2. Tổng quan xác thực toàn chuỗi + nút Kiểm chứng */}
        <TraceabilityVerificationSummary
          summary={verificationSummary}
          verifying={verifying}
          cooldown={verifyCooldown}
          onVerify={handleVerify}
        />

        {/* 3. Hành trình blockchain 5 chặng (gộp NCC xuất hàng & nguồn gốc nguyên liệu) */}
        <TraceabilityBlockchainCard
          steps={blockchainSteps}
          onNotify={showToast}
        />
      </div>
    </div>
  )
}
