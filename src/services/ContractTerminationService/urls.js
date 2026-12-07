export const terminationUrls = {
  list: "/contract-terminations",
  request: "/contract-terminations",
  notices: "/contract-terminations/notices",
  detail: id => `/contract-terminations/${id}`,
  withdraw: id => `/contract-terminations/${id}/withdraw`,
  acknowledge: id => `/contract-terminations/${id}/acknowledge`,
  replacements: id => `/contract-terminations/${id}/replacements`,
  dismiss: id => `/contract-terminations/${id}/dismiss`,
}
