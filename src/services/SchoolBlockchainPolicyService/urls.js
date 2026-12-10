// Bật/tắt ghi blockchain theo từng trường (be/specs/school-blockchain-policy, BC-08).
export const apiSchoolBlockchainPolicy = "/school-blockchain-policy/me"
export const apiSchoolBlockchainPolicyChanges = `${apiSchoolBlockchainPolicy}/changes`
export const apiSchoolBlockchainPolicyChange = id =>
  `${apiSchoolBlockchainPolicyChanges}/${encodeURIComponent(id)}`
