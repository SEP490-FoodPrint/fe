import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Button, Pagination, Skeleton, Stack } from "@mui/material"
import IngredientWasteRateService from "src/services/IngredientWasteRateService"
import WasteRateRequestCard from "./WasteRateRequestCard"

const LIMIT = 10

/** Lịch sử đề xuất tỷ lệ hao hụt của trường; `status` lọc theo trạng thái (bỏ trống = tất cả). */
function WasteRateRequestHistory({ status, reloadKey, renderActions, emptyText }) {
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ loading: true, items: [], total: 0, error: "" })
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    setState(current => ({ ...current, loading: true, error: "" }))
    IngredientWasteRateService.listRequests({ status, page, limit: LIMIT })
      .then(result => {
        if (active) setState({ loading: false, items: result.items, total: result.total, error: "" })
      })
      .catch(failure => {
        if (active)
          setState(current => ({
            ...current,
            loading: false,
            error: failure?.response?.data?.message || "Không tải được lịch sử đề xuất.",
          }))
      })
    return () => {
      active = false
    }
  }, [status, page, reloadKey, retry])

  if (state.loading) return <Skeleton variant="rounded" height={240} />
  if (state.error)
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" onClick={() => setRetry(value => value + 1)}>
            Thử lại
          </Button>
        }
      >
        {state.error}
      </Alert>
    )
  if (!state.items.length) return <Alert severity="info">{emptyText}</Alert>
  const pageCount = Math.max(1, Math.ceil(state.total / LIMIT))
  return (
    <Stack spacing={2}>
      {state.items.map(request => (
        <WasteRateRequestCard
          key={request.id}
          request={request}
          actions={renderActions?.(request)}
        />
      ))}
      {pageCount > 1 && (
        <Pagination
          count={pageCount}
          page={page}
          color="primary"
          shape="rounded"
          onChange={(_, next) => setPage(next)}
        />
      )}
    </Stack>
  )
}

WasteRateRequestHistory.propTypes = {
  status: PropTypes.string,
  reloadKey: PropTypes.number,
  renderActions: PropTypes.func,
  emptyText: PropTypes.string,
}

WasteRateRequestHistory.defaultProps = {
  emptyText: "Chưa có đề xuất nào.",
}

export default WasteRateRequestHistory
