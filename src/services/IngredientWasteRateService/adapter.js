export const readWasteRates = response => response?.data?.items || []

export const readRequestList = response => ({
  items: response?.data?.items || [],
  total: response?.data?.total || 0,
  page: response?.data?.page || 1,
  limit: response?.data?.limit || 20,
  pendingCount: response?.data?.pendingCount || 0,
})

export const readRequest = response => response.data
