export const apiGetSuppliers = "/suppliers"
export const apiGetSupplierRelationships = "/school-supplier-relationships"

export const supplierUrls = {
  directory: "/supplier-directory",
  partners: "/supplier-partnerships",
  detail: id => `/supplier-directory/${id}`,
  certificationDocument: (supplierId, certificationId, documentId) =>
    `/supplier-directory/${supplierId}/certifications/${certificationId}/documents/${documentId}`,
  locations: "/supplier-locations",
  filters: "/supplier-directory-filters",
  contracts: "/supplier-contracts",
  contract: id => `/supplier-contracts/${id}`,
  documents: id => `/supplier-contracts/${id}/documents`,
  document: id => `/supplier-contract-documents/${id}`,
  activate: id => `/supplier-contracts/${id}/activate`,
  transition: (id, action) => `/supplier-partnerships/${id}/${action}`,
  ingredientHandling: (supplierId) =>
    `/supplier-partnerships/${supplierId}/ingredient-handling`,
}
