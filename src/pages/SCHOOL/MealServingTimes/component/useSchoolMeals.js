import { useEffect, useState } from "react"
import SchoolMealService from "src/services/SchoolMealService"

// undefined: đang tải; null: tải lỗi (máy chủ vẫn kiểm khi lưu); mảng: danh sách bữa của trường.
export default function useSchoolMeals() {
  const [meals, setMeals] = useState()

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const load = async () => {
      try {
        const response = await SchoolMealService.list(controller.signal)
        if (active) setMeals(Array.isArray(response?.data) ? response.data : null)
      } catch {
        if (active) setMeals(null)
      }
    }
    void load()
    return () => {
      active = false
      controller.abort()
    }
  }, [])

  return meals
}
