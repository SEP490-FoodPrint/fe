export const PROOF_KINDS = ["deliveries", "delivery-declarations", "cooking-batches", "retained-samples", "registrations", "meal-distributions"]

const kindPath = kind => {
  if (!PROOF_KINDS.includes(kind)) throw new Error("Loại bằng chứng không hợp lệ.")
  return `/blockchain-proofs/${kind}`
}

export const apiGetProofVersions = (kind, recordId) => `${kindPath(kind)}/${encodeURIComponent(recordId)}/versions`
export const apiVerifyProofVersion = (kind, versionId) => `${kindPath(kind)}/versions/${encodeURIComponent(versionId)}/verify`
export const apiAnchorProofVersion = (kind, versionId) => `${kindPath(kind)}/versions/${encodeURIComponent(versionId)}/anchor`

/** Reverse trace: a transaction hash (or on-chain record id) back to the sealed step. */
export const apiLookupProof = "/blockchain-proofs/lookup"

export const TRACE_NODE_TYPES = ["delivery", "lot", "cooking-batch", "sample", "allocation"]
/** Business codes the board can start an investigation from. */
export const TRACE_SEARCH_TYPES = ["delivery", "lot", "cooking-batch"]

export const apiTraceSearch = "/blockchain-proofs/trace/search"
export const apiTrace = (nodeType, id) => {
  if (!TRACE_NODE_TYPES.includes(nodeType)) throw new Error("Loại bản ghi không hợp lệ.")
  return `/blockchain-proofs/trace/${nodeType}/${encodeURIComponent(id)}`
}

export const apiGetGradeMeals = "/blockchain-proofs/chains/grade-meals"
/** `gradeId` null means the classes of a school not yet in a grade. */
export const apiGetGradeChain = gradeId => `${apiGetGradeMeals}/${encodeURIComponent(gradeId || "none")}`

const publicSchoolPath = schoolCode => `/blockchain-proofs/public/schools/${encodeURIComponent(schoolCode)}/grade-meals`
export const apiGetPublicGradeMeals = schoolCode => publicSchoolPath(schoolCode)
export const apiGetPublicGradeChain = (schoolCode, gradeId) =>
  `${publicSchoolPath(schoolCode)}/${encodeURIComponent(gradeId || "none")}`
