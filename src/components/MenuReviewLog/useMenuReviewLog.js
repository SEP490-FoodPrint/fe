import { useEffect, useState } from "react"
import MenuService from "src/services/MenuService"
import { sortReviewLog } from "./reviewLog"

/** Tải nhật ký nhận xét của BGH; `version` đổi (ví dụ trạng thái thực đơn đổi) thì tải lại. */
export default function useMenuReviewLog(menuId, version = "") {
  const [state, setState] = useState({ menuId: null, items: [], loading: false, error: "" })
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!menuId) return undefined
    let active = true
    setState(prev => ({ menuId, items: prev.menuId === menuId ? prev.items : [], loading: true, error: "" }))
    MenuService.getReviewLog(menuId)
      .then(items => {
        if (active) setState({ menuId, items: sortReviewLog(items), loading: false, error: "" })
      })
      .catch(error => {
        if (active) setState({ menuId, items: [], loading: false, error: error?.message || "Không tải được nhận xét của Ban Giám hiệu." })
      })
    return () => {
      active = false
    }
  }, [menuId, version, retry])

  const current = state.menuId === menuId ? state : { items: [], loading: Boolean(menuId), error: "" }
  return { ...current, retry: () => setRetry(value => value + 1) }
}
