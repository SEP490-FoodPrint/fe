import { useContext, useEffect, useState } from "react"
import { StoreContext } from "src/contexts"
import BlockchainProofService from "src/services/BlockchainProofService"
import { differencesHaveValues, proofDifferences } from "src/services/BlockchainProofService/verification"

/**
 * "Đã thay đổi gì" của một bằng chứng đang mở. API công khai đã trả giá trị lúc niêm
 * phong và hiện tại (be/specs/public-verification-values), nên thường dùng luôn
 * `record.differences`. Chỉ khi nhận được nhãn không kèm giá trị (máy chủ cũ) mà tài khoản
 * có quyền kiểm chứng thì mới hỏi thêm API kiểm chứng của nhà trường; không có quyền, hoặc
 * API lỗi, thì giữ nguyên nhãn.
 *
 * `record` cần `id` (phiên bản bằng chứng), `kind`, `stateCode` và `differences`.
 */
export default function useProofChanges(record) {
  const { userStore } = useContext(StoreContext) || {}
  const canReveal = Boolean(userStore?.user?.permissions?.includes("traceability.verify"))
  const base = record?.differences || null
  const key = record?.id && record?.kind ? `${record.kind}:${record.id}` : null
  const needsValues = Boolean(
    canReveal &&
      key &&
      record.stateCode === "MISMATCH" &&
      base &&
      !base.unknown &&
      base.items.length > 0 &&
      !differencesHaveValues(base),
  )
  const [loaded, setLoaded] = useState({ key: null, differences: null, loading: false })

  useEffect(() => {
    if (!needsValues) return undefined
    let alive = true
    setLoaded({ key, differences: null, loading: true })
    BlockchainProofService.verify(record.kind, record.id)
      .then(version => {
        if (alive) setLoaded({ key, differences: proofDifferences(version.verification), loading: false })
      })
      .catch(() => {
        if (alive) setLoaded({ key, differences: null, loading: false })
      })
    return () => {
      alive = false
    }
    // `record` is read through `key`; a new object for the same proof must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, needsValues])

  const mine = loaded.key === key ? loaded : null
  const revealed = mine?.differences && differencesHaveValues(mine.differences) ? mine.differences : null
  return { differences: revealed || base, loading: Boolean(needsValues && mine?.loading) }
}
