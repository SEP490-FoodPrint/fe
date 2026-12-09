import { useCallback, useEffect, useRef, useState } from "react"
import TraceabilityService from "src/services/TraceabilityService"

const hasProofsOf = data =>
  Boolean(
    data &&
      !data.isNotFound &&
      !data.blockchainProofError &&
      Array.isArray(data.blockchainProof?.nodes) &&
      data.blockchainProof.nodes.length > 0,
  )

/**
 * Tự kiểm chứng một bữa truy xuất ngay khi đã có dữ liệu: người xem (kể cả phụ huynh)
 * không phải biết có một nút cần bấm. Trang hiện dữ liệu thường trước, rồi gọi lại
 * chính API đó với `verify=true` (BE có cache ngắn dùng chung, không gọi RPC từ trình
 * duyệt). Bữa chưa có bằng chứng, hoặc blockchain đang tắt, thì không có gì để kiểm.
 *
 * `params` là tham số của GET /meal-traceability/grade, `baseData` là kết quả chưa kiểm.
 * Trả về dữ liệu nên hiển thị và trạng thái: "idle" | "running" | "done" | "failed".
 */
export default function useAutoVerification(params, baseData) {
  const key = params ? JSON.stringify(params) : null
  const hasProofs = hasProofsOf(baseData)
  const [result, setResult] = useState({ key: null, state: "idle", data: null, verifiedAt: null })
  const abortRef = useRef(null)

  const run = useCallback(() => {
    if (!key) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setResult({ key, state: "running", data: null, verifiedAt: null })
    TraceabilityService.verifyGradeMealTraceability(JSON.parse(key), controller.signal)
      .then(data => {
        if (controller.signal.aborted) return
        if (data && !data.isNotFound)
          setResult({ key, state: "done", data, verifiedAt: new Date().toISOString() })
        else setResult({ key, state: "failed", data: null, verifiedAt: null })
      })
      .catch(error => {
        if (controller.signal.aborted || error?.name === "CanceledError") return
        setResult({ key, state: "failed", data: null, verifiedAt: null })
      })
  }, [key])

  useEffect(() => {
    if (!hasProofs) return undefined
    run()
    return () => abortRef.current?.abort()
  }, [hasProofs, run])

  const mine = result.key === key ? result : null
  // Trước khi lượt kiểm kịp chạy, đã có bằng chứng thì nói "đang kiểm" ngay, không để
  // chớp qua "Chưa kiểm chứng".
  const state = mine?.state || (hasProofs ? "running" : "idle")
  return {
    data: mine?.data || baseData,
    state,
    verifiedAt: mine?.verifiedAt || null,
    retry: state === "running" ? null : run,
  }
}
