import { useContext, useEffect, useState } from "react"
import { StoreContext } from "src/contexts"
import MealPauseService from "src/services/MealPauseService"

let cache = { at: 0, promise: null }
const TTL = 60 * 1000

const load = () => {
  if (!cache.promise || Date.now() - cache.at > TTL) {
    cache = {
      at: Date.now(),
      promise: MealPauseService.list()
        .then(response => response.data || [])
        .catch(() => []),
    }
  }
  return cache.promise
}

/** Danh sách đợt tạm dừng bán trú còn hiệu lực của người dùng hiện tại (dùng chung, nhớ 1 phút). */
export function useMealPauses() {
  const { userStore } = useContext(StoreContext)
  const role = userStore?.user?.role
  const [pauses, setPauses] = useState([])

  useEffect(() => {
    if (!role) return undefined
    let active = true
    load().then(items => {
      if (active) setPauses(items)
    })
    return () => {
      active = false
    }
  }, [role])

  return pauses
}

/** Quên bản nhớ sau khi gửi thông báo hoặc tạo đợt mới. */
export const resetMealPauses = () => {
  cache = { at: 0, promise: null }
}
