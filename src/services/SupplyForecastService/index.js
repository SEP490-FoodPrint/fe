import http from "../01_axios"
import { apiSupplyForecastSchools, apiSupplyForecastWeek } from "./urls"

const get = (url, weekStart, signal) =>
  http.get(url, { params: { weekStart }, signal, notifyOnError: false }).then(response => {
    if (response?.success === false) throw new Error(response.message)
    return response?.data ?? null
  })

const SupplyForecastService = {
  listSchools: (weekStart, { signal } = {}) =>
    get(apiSupplyForecastSchools, weekStart, signal),
  getSchoolWeek: (schoolId, weekStart, { signal } = {}) =>
    get(apiSupplyForecastWeek(schoolId), weekStart, signal),
}

export default SupplyForecastService
