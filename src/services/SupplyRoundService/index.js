import http from "../01_axios"
import { apiSupplyRounds, apiSupplyRoundSync, apiSupplyRoundDishPlan, apiSupplyRoundDishApproval } from "./urls"

const SupplyRoundService = {
  get: params => http.get(apiSupplyRounds, { params, notifyOnError: false }),
  // Kho mở đợt hôm nay: chạy lại bước tự động lập mẻ (idempotent) rồi trả kế hoạch; ngày khác chỉ đọc.
  sync: ({ date, batchNo }) =>
    http.post(apiSupplyRoundSync, { date, batchNo: String(batchNo) }, { notifyOnError: false }),
  retry: (roundId, dishId) => http.post(apiSupplyRoundDishPlan(roundId, dishId), {}, { notifyOnError: false }),
  approve: (roundId, dishId, planVersion) => http.post(apiSupplyRoundDishApproval(roundId, dishId), { planVersion }, { notifyOnError: false }),
}

export default SupplyRoundService
