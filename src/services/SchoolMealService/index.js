import http from "../01_axios"
import { apiOverdueSchoolMeals, apiSchoolMeal, apiSchoolMeals } from "./urls"

const list = signal => http.get(apiSchoolMeals, { notifyOnError: false, signal })
const overdue = ({ date, signal } = {}) =>
  http.get(apiOverdueSchoolMeals, { params: { date }, notifyOnError: false, signal })
const create = body => http.post(apiSchoolMeals, body, { notifyOnError: false })
const update = (id, body) => http.patch(apiSchoolMeal(id), body, { notifyOnError: false })
const remove = id => http.delete(apiSchoolMeal(id), { notifyOnError: false })

export default { list, overdue, create, update, remove }
