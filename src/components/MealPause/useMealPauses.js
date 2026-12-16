import { useContext, useEffect, useState } from "react"
import { StoreContext } from "src/contexts"
import MealPauseService from "src/services/MealPauseService"

let cache = { key: "", at: 0, promise: null }
const TTL = 60 * 1000

const load = key => {
  if (!cache.promise || cache.key !== key || Date.now() - cache.at > TTL) {
    cache = {
      key,
      at: Date.now(),
      promise: MealPauseService.list()
        .then(response => response.data || [])
        .catch(() => []),
    }
  }
  return cache.promise
}

/** Danh sách đợt tạm dừng bán trú còn hiệu lực của người dùng hiện tại (dùng chung, nhớ 1 phút theo tài khoản). */
export function useMealPauses() {
  const { userStore } = useContext(StoreContext)
  const userId = userStore?.user?.id || userStore?.user?.userId || ""
  const role = userStore?.user?.role || ""
  const cacheKey = `${userId}:${role}`
  const [pauses, setPauses] = useState([])

  useEffect(() => {
    if (!role) {
      setPauses([])
      return undefined
    }
    let active = true
    load(cacheKey).then(items => {
      if (active) setPauses(items)
    })
    return () => {
      active = false
    }
  }, [role, cacheKey])

  return pauses
}

/** Quên bản nhớ sau khi gửi thông báo hoặc tạo đợt mới. */
export const resetMealPauses = () => {
  cache = { key: "", at: 0, promise: null }
}
