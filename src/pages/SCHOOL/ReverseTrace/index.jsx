import React, { useCallback, useEffect, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Alert, Button, Skeleton } from "@mui/material"
import { FileSearch, SearchX } from "lucide-react"
import BlockchainProofService from "src/services/BlockchainProofService"
import { isLookupHash, normalizeHash } from "src/services/BlockchainProofService/lookupAdapter"
import { SEARCH_TYPES, isCodeSearch } from "src/services/BlockchainProofService/traceAdapter"
import ReverseTraceSearch from "./component/ReverseTraceSearch"
import ReverseTraceVerdict from "./component/ReverseTraceVerdict"
import ReverseTraceSummary from "./component/ReverseTraceSummary"
import ReverseTraceRelated from "./component/ReverseTraceRelated"
import ReverseTraceCandidates from "./component/ReverseTraceCandidates"
import ReverseTraceTree from "./component/ReverseTraceTree"
import ReverseTraceImpact from "./component/ReverseTraceImpact"
import ReverseTraceProofs from "./component/ReverseTraceProofs"
import styles from "./index.module.scss"

const FORMAT_ERROR = "Mã gồm 0x và 64 ký tự (0–9, a–f). Hãy sao chép lại từ nhãn “Đã niêm phong” hoặc từ Etherscan."
const CODE_ERROR = "Nhập ít nhất 2 ký tự của mã cần tìm."
const IDLE = { status: "idle", result: null, message: "" }

// Mã đang tra được nhớ trong phiên của tab để quay lại từ trang khác (menu mở đường dẫn trơn)
// vẫn thấy đúng kết quả.
const MEMORY_KEY = "reverse-trace-hash"

function readMemory() {
  try {
    const value = normalizeHash(sessionStorage.getItem(MEMORY_KEY));
    return isLookupHash(value) ? value : "";
  } catch {
    return "";
  }
}

function writeMemory(value) {
  try {
    if (value) sessionStorage.setItem(MEMORY_KEY, value);
    else sessionStorage.removeItem(MEMORY_KEY);
  } catch {
    // Trình duyệt chặn lưu trữ: chỉ mất việc nhớ mã.
  }
}

const errorMessage = (error, fallback) => {
  if (error.status === 403) return "Bạn không có quyền dùng công cụ điều tra này."
  if (error.status === 404) return "Máy chủ chưa hỗ trợ tính năng này. Hãy cập nhật backend rồi thử lại."
  if (error.status === 409) return "Hệ thống blockchain đang tắt nên chưa kiểm chứng được."
  return error.message || fallback
}

/**
 * Reverse trace for the management board. Two ways in: a blockchain transaction
 * hash (what was sealed, compared with the chain — be/specs/blockchain-hash-lookup),
 * or a business code off a slip or a label, which opens the two-direction
 * investigation graph (be/specs/reverse-trace-graph). Both live in the URL so a
 * result can be shared and the back button works.
 */
export default function ReverseTrace() {
  const [params, setParams] = useSearchParams()
  const queryHash = normalizeHash(params.get("hash"))
  const queryType = SEARCH_TYPES.some(item => item.key === params.get("type")) ? params.get("type") : "hash"
  const queryNode = params.get("node") || ""
  const queryId = params.get("id") || ""
  const [remembered] = useState(readMemory)
  const [type, setType] = useState(queryType)
  const [input, setInput] = useState(queryType === "hash" ? queryHash : params.get("q") || "")
  const [formatError, setFormatError] = useState("")
  const [state, setState] = useState(IDLE)
  const [attempt, setAttempt] = useState(0)
  // Kết quả kiểm chứng đã lưu trong CSDL chỉ được coi là "đã kiểm" sau khi BGH
  // bấm kiểm chứng ở lần xem này.
  const [checked, setChecked] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const top = useRef(null)

  // Mở từ menu (không có tham số) thì dùng lại mã đã tra; tham số trên đường dẫn được ưu tiên.
  useEffect(() => {
    if (!params.has("hash") && !params.has("q") && !params.has("id") && remembered)
      setParams({ hash: remembered }, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    writeMemory(isLookupHash(queryHash) ? queryHash : "")
  }, [queryHash])

  useEffect(() => {
    setType(queryType)
  }, [queryType])

  const pick = useCallback(
    (item, { replace = false } = {}) => {
      const next = { node: item.nodeType, id: item.id }
      if (isCodeSearch(type) && input.trim()) {
        next.type = type
        next.q = input.trim()
      }
      setParams(next, { replace })
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    },
    [type, input, setParams],
  )

  // Tra theo mã giao dịch: dữ liệu đã niêm phong của một bước.
  useEffect(() => {
    if (queryType !== "hash" || queryNode) return undefined
    setInput(queryHash)
    if (!queryHash) {
      setFormatError("")
      setState(IDLE)
      return undefined
    }
    if (!isLookupHash(queryHash)) {
      setFormatError(FORMAT_ERROR)
      setState(IDLE)
      return undefined
    }
    setFormatError("")
    const controller = new AbortController()
    setState({ status: "loading", result: null, message: "" })
    BlockchainProofService.lookup(queryHash, { signal: controller.signal })
      .then(result => setState({ status: "done", result, message: "" }))
      .catch(error => {
        if (controller.signal.aborted) return
        if (error.notFound) setState({ status: "notfound", result: null, message: "" })
        else setState({ status: "error", result: null, message: errorMessage(error, "Không tra cứu được. Vui lòng thử lại.") })
      })
    return () => controller.abort()
  }, [queryType, queryHash, queryNode, attempt])

  // Tìm theo mã nghiệp vụ: danh sách điểm vào để chọn.
  useEffect(() => {
    if (!isCodeSearch(queryType) || queryNode) return undefined
    const q = (params.get("q") || "").trim()
    setInput(q)
    if (!q) {
      setFormatError("")
      setState(IDLE)
      return undefined
    }
    if (q.length < 2) {
      setFormatError(CODE_ERROR)
      setState(IDLE)
      return undefined
    }
    setFormatError("")
    const controller = new AbortController()
    setState({ status: "loading", result: null, message: "" })
    BlockchainProofService.traceSearch(queryType, q, { signal: controller.signal })
      .then(items => {
        if (controller.signal.aborted) return
        if (!items.length) setState({ status: "notfound", result: null, message: "" })
        else if (items.length === 1) pick(items[0], { replace: true })
        else setState({ status: "candidates", result: items, message: "" })
      })
      .catch(error => {
        if (controller.signal.aborted) return
        setState({ status: "error", result: null, message: errorMessage(error, "Không tìm được mã này. Vui lòng thử lại.") })
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryType, params.get("q"), queryNode, attempt])

  // Cây truy xuất của một bản ghi đã chọn. Hiện cây trước rồi tự kiểm chứng ngay:
  // người xem không phải biết còn một nút cần bấm mới có kết quả.
  useEffect(() => {
    if (!queryNode || !queryId) return undefined
    setChecked(false)
    setVerifying(false)
    const controller = new AbortController()
    const { signal } = controller
    setState({ status: "loading", result: null, message: "" })
    BlockchainProofService.trace(queryNode, queryId, { signal })
      .then(result => {
        setState({ status: "trace", result, message: "" })
        if (!result.proofs.length) return
        setVerifying(true)
        BlockchainProofService.trace(queryNode, queryId, { verify: true, signal })
          .then(verified => {
            if (signal.aborted) return
            setState({ status: "trace", result: verified, message: "" })
            setChecked(true)
          })
          .catch(error => {
            if (signal.aborted) return
            setState(current => ({ ...current, message: errorMessage(error, "Không kiểm chứng được. Vui lòng thử lại.") }))
          })
          .finally(() => !signal.aborted && setVerifying(false))
      })
      .catch(error => {
        if (controller.signal.aborted) return
        if (error.status === 404) setState({ status: "notfound", result: null, message: "" })
        else setState({ status: "error", result: null, message: errorMessage(error, "Không truy xuất được bản ghi này.") })
      })
    return () => controller.abort()
  }, [queryNode, queryId, attempt])

  const search = useCallback(() => {
    const value = input.trim()
    if (type === "hash") {
      const hash = normalizeHash(value)
      if (!isLookupHash(hash)) {
        setFormatError(FORMAT_ERROR)
        return
      }
      setFormatError("")
      if (hash.toLowerCase() === queryHash.toLowerCase() && !queryNode) setAttempt(count => count + 1)
      else setParams({ hash })
    } else {
      if (value.length < 2) {
        setFormatError(CODE_ERROR)
        return
      }
      setFormatError("")
      if (value === (params.get("q") || "") && !queryNode) setAttempt(count => count + 1)
      else setParams({ type, q: value })
    }
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, type, queryHash, queryNode, setParams])

  const changeType = next => {
    setType(next)
    setFormatError("")
    setInput("")
    setParams(next === "hash" ? {} : { type: next })
  }

  const clear = () => {
    setInput("")
    setFormatError("")
    setParams(type === "hash" ? {} : { type })
  }

  const verify = async () => {
    setVerifying(true)
    try {
      const result = await BlockchainProofService.trace(queryNode, queryId, { verify: true })
      setState({ status: "trace", result, message: "" })
      setChecked(true)
    } catch (error) {
      setState(current => ({ ...current, message: errorMessage(error, "Không kiểm chứng được. Vui lòng thử lại.") }))
    } finally {
      setVerifying(false)
    }
  }

  const retry = () => setAttempt(count => count + 1)
  const { status, result, message } = state

  return (
    <div className={styles.page} ref={top}>
      <header>
        <h1 className={styles.title}>Truy xuất ngược</h1>
        <p className={styles.intro}>
          Từ mã giao dịch blockchain hoặc mã nghiệp vụ trên giấy tờ, xem lại nguồn gốc nguyên liệu, nơi đã dùng và phạm vi cần
          kiểm tra khi có sự cố.
        </p>
      </header>

      <ReverseTraceSearch
        type={type}
        onType={changeType}
        value={input}
        onChange={value => {
          setInput(value)
          if (formatError) setFormatError("")
        }}
        onSubmit={search}
        onClear={clear}
        loading={status === "loading"}
        error={formatError}
      />

      {status === "idle" && (
        <div className={styles.empty}>
          <FileSearch size={32} aria-hidden="true" />
          <p>{type === "hash" ? "Dán mã giao dịch vào ô trên để xem dữ liệu đã được niêm phong." : "Nhập mã nghiệp vụ vào ô trên để xem nguồn gốc và nơi đã dùng."}</p>
        </div>
      )}

      {status === "loading" && (
        <div className={styles.loading} role="status" aria-label="Đang tra cứu">
          <Skeleton variant="rounded" height={96} />
          <Skeleton variant="rounded" height={220} />
        </div>
      )}

      {status === "notfound" && (
        <div className={styles.empty} role="status">
          <SearchX size={32} aria-hidden="true" />
          <p className={styles.emptyTitle}>Không tìm thấy bản ghi nào</p>
          <p>Bản ghi có thể thuộc trường khác hoặc mã bị nhập sai. Kiểm tra lại rồi thử lại.</p>
        </div>
      )}

      {status === "error" && (
        <Alert
          severity="error"
          action={<Button color="inherit" size="small" onClick={retry}>Thử lại</Button>}
        >
          {message}
        </Alert>
      )}

      {status === "candidates" && result && <ReverseTraceCandidates items={result} onPick={pick} />}

      {status === "trace" && result && (
        <div className={styles.trace}>
          <section className={styles.root}>
            <span className={styles.rootKind}>{result.root.typeLabel}</span>
            <h2 className={styles.rootLabel}>{result.root.label}</h2>
          </section>
          {message && <Alert severity="error">{message}</Alert>}
          <ReverseTraceImpact result={result} onVerify={verify} verifying={verifying} />
          <ReverseTraceTree result={result} onPick={pick} />
          <ReverseTraceProofs proofs={result.proofs} checked={checked} checking={verifying && !checked} />
        </div>
      )}

      {status === "done" && result && (
        <div className={styles.result}>
          <div className={styles.main}>
            <ReverseTraceVerdict result={result} onRetry={retry} />
            <ReverseTraceSummary summary={result.summary} eventLabel={result.proof.eventLabel} version={result.proof.version} />
          </div>
          <div className={styles.side}>
            <ReverseTraceRelated items={result.related} current={result.summary.title} onOpen={value => setParams({ hash: normalizeHash(value) })} />
          </div>
        </div>
      )}
    </div>
  )
}
