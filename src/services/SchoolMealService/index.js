import http from "../01_axios"
import { apiOverdueSchoolMeals, apiSchoolMeal, apiSchoolMeals } from "./urls"

// includeDeleted: trả cả bữa đã xóa (isDeleted) để hiện tên bữa của dữ liệu cũ; màn cấu hình bữa không dùng.
const list = (signal, { includeDeleted = false } = {}) =>
  http.get(apiSchoolMeals, {
    params: includeDeleted ? { includeDeleted: "true" } : undefined,
    notifyOnError: false,
    signal,
  })
const overdue = ({ date, signal } = {}) =>
  http.get(apiOverdueSchoolMeals, { params: { date }, notifyOnError: false, signal })
const create = body => http.post(apiSchoolMeals, body, { notifyOnError: false })
const update = (id, body) => http.patch(apiSchoolMeal(id), body, { notifyOnError: false })
const remove = id => http.delete(apiSchoolMeal(id), { notifyOnError: false })

export default { list, overdue, create, update, remove }
