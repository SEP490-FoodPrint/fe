import http from "../01_axios"
import { terminationUrls } from "./urls"

/** specs/supplier-contract-termination (BE): yêu cầu chấm dứt hợp đồng giữa trường và nhà cung cấp. */
const ContractTerminationService = {
  list: (params, signal) => http.get(terminationUrls.list, { params, signal }),
  getDetail: (id, signal) => http.get(terminationUrls.detail(id), { signal }),
  request: body => http.post(terminationUrls.request, body),
  withdraw: id => http.post(terminationUrls.withdraw(id)),
  acknowledge: id => http.post(terminationUrls.acknowledge(id)),
  saveReplacements: (id, items) =>
    http.put(terminationUrls.replacements(id), { items }),
  // Cảnh báo không làm phiền người dùng bằng thông báo lỗi chung
  notices: signal =>
    http.get(terminationUrls.notices, { signal, notifyOnError: false }),
  replacementOpportunities: (supplierId, signal) =>
    http.get(terminationUrls.opportunities, {
      params: { supplierId },
      signal,
      notifyOnError: false,
    }),
  dismiss: id => http.post(terminationUrls.dismiss(id)),
}

export default ContractTerminationService
