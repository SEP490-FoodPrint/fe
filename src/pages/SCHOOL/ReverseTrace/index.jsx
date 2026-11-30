import React, { useCallback, useEffect, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Alert, Button, Skeleton } from "@mui/material"
import { FileSearch, SearchX } from "lucide-react"
import BlockchainProofService from "src/services/BlockchainProofService"
import { isLookupHash, normalizeHash } from "src/services/BlockchainProofService/lookupAdapter"
import ReverseTraceSearch from "./component/ReverseTraceSearch"
import ReverseTraceVerdict from "./component/ReverseTraceVerdict"
import ReverseTraceSummary from "./component/ReverseTraceSummary"
import ReverseTraceRelated from "./component/ReverseTraceRelated"
import styles from "./index.module.scss"

const FORMAT_ERROR = "Mã gồm 0x và 64 ký tự (0–9, a–f). Hãy sao chép lại từ nhãn “Đã niêm phong” hoặc từ Etherscan."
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

/**
 * Reverse trace for the management board: paste a blockchain transaction hash and read back
 * what was sealed, with the stored data compared to the chain (be/specs/blockchain-hash-lookup).
 * The hash lives in the URL (?hash=), so a result can be shared and the back button works.
 */
export default function ReverseTrace() {
  const [params, setParams] = useSearchParams()
  const queryHash = normalizeHash(params.get("hash"))
  const [remembered] = useState(readMemory)
  const [input, setInput] = useState(queryHash)
  const [formatError, setFormatError] = useState("")
  const [state, setState] = useState(IDLE)
  const [attempt, setAttempt] = useState(0)
  const top = useRef(null)

  // Mở từ menu (không có ?hash=) thì dùng lại mã đã tra; ?hash= trên đường dẫn thì được ưu tiên.
  useEffect(() => {
    if (!params.has("hash") && remembered) setParams({ hash: remembered }, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    writeMemory(isLookupHash(queryHash) ? queryHash : "")
  }, [queryHash])

  useEffect(() => {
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
        else if (error.status === 404) setState({ status: "error", result: null, message: "Máy chủ chưa hỗ trợ tra cứu mã blockchain. Hãy cập nhật backend rồi thử lại." })
        else if (error.status === 403) setState({ status: "error", result: null, message: "Bạn không có quyền tra cứu mã này." })
        else setState({ status: "error", result: null, message: error.message || "Không tra cứu được. Vui lòng thử lại." })
      })
    return () => controller.abort()
  }, [queryHash, attempt])

  const lookup = useCallback(
    value => {
      const hash = normalizeHash(value)
      if (!isLookupHash(hash)) {
        setFormatError(FORMAT_ERROR)
        return
      }
      setFormatError("")
      if (hash.toLowerCase() === queryHash.toLowerCase()) setAttempt(count => count + 1)
      else setParams({ hash })
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    },
    [queryHash, setParams],
  )

  const clear = () => {
    setInput("")
    setFormatError("")
    setParams({})
  }

  const retry = () => setAttempt(count => count + 1)
  const { status, result, message } = state

  return (
    <div className={styles.page} ref={top}>
      <header>
        <h1 className={styles.title}>Truy xuất ngược</h1>
        <p className={styles.intro}>Từ mã giao dịch blockchain, xem lại dữ liệu đã được niêm phong và kiểm tra có khớp với blockchain không.</p>
      </header>

      <ReverseTraceSearch
        value={input}
        onChange={value => {
          setInput(value)
          if (formatError) setFormatError("")
        }}
        onSubmit={() => lookup(input)}
        onClear={clear}
        loading={status === "loading"}
        error={formatError}
      />

      {status === "idle" && !queryHash && (
        <div className={styles.empty}>
          <FileSearch size={32} aria-hidden="true" />
          <p>Dán mã giao dịch vào ô trên để xem dữ liệu đã được niêm phong.</p>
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
          <p className={styles.emptyTitle}>Không tìm thấy mã này</p>
          <p>Mã có thể thuộc trường khác hoặc một hệ thống blockchain khác. Kiểm tra lại mã rồi thử lại.</p>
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

      {status === "done" && result && (
        <div className={styles.result}>
          <div className={styles.main}>
            <ReverseTraceVerdict result={result} onRetry={retry} />
            <ReverseTraceSummary summary={result.summary} eventLabel={result.proof.eventLabel} version={result.proof.version} />
          </div>
          <div className={styles.side}>
            <ReverseTraceRelated items={result.related} current={result.summary.title} onOpen={lookup} />
          </div>
        </div>
      )}
    </div>
  )
}
