import React, { useContext, useEffect, useState } from "react"
import { useParams, useSearchParams } from "react-router-dom"
import { ORG_TYPES, ROLES } from "src/constants/roles"
import { StoreContext } from "src/contexts"
import ROUTER from "src/router/ROUTER"
import ContractTerminationService from "src/services/ContractTerminationService"
import TerminationDetail from "./component/TerminationDetail"
import TerminationList from "./component/TerminationList"

/** Màn "Chấm dứt hợp đồng" dùng chung cho nhà trường và quản trị nhà cung cấp. */
function ContractTerminations() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const { userStore } = useContext(StoreContext)
  const user = userStore?.user
  const side = user?.orgType === ORG_TYPES.SUPPLIER ? "SUPPLIER" : "SCHOOL"
  const basePath =
    side === "SUPPLIER"
      ? ROUTER.SUPPLIER_CONTRACT_TERMINATIONS
      : ROUTER.SCHOOL_CONTRACT_TERMINATIONS
  const status = params.get("status") || ""
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (id) return undefined
    const controller = new AbortController()
    setLoading(true)
    setError("")
    ContractTerminationService.list(
      status ? { status } : {},
      controller.signal,
    )
      .then(response => {
        if (!controller.signal.aborted) setRows(response.data || [])
      })
      .catch(failure => {
        if (controller.signal.aborted) return
        setRows([])
        setError(failure?.message || "Không tải được danh sách yêu cầu.")
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [id, status, reload])

  if (id)
    return (
      <TerminationDetail
        id={id}
        side={side}
        basePath={basePath}
        role={user?.role}
        // Rút, xác nhận: quản trị NCC; BGH, Hành chính của trường (nhân viên dinh dưỡng chỉ chọn nguyên liệu)
        canWrite={
          side === "SUPPLIER"
            ? user?.role === ROLES.INGREDIENT_SUPPLIER_ADMIN
            : [
                ROLES.SCHOOL_MANAGEMENT_BOARD,
                ROLES.SCHOOL_ADMINISTRATION,
              ].includes(user?.role)
        }
        canMap={
          side === "SCHOOL" &&
          [
            ROLES.SCHOOL_MANAGEMENT_BOARD,
            ROLES.SCHOOL_ADMINISTRATION,
            ROLES.SCHOOL_NUTRITION_OFFICER,
          ].includes(user?.role)
        }
      />
    )
  return (
    <TerminationList
      side={side}
      basePath={basePath}
      rows={rows}
      loading={loading}
      error={error}
      status={status}
      onStatusChange={value => setParams(value ? { status: value } : {})}
      onRetry={() => setReload(value => value + 1)}
    />
  )
}

export default ContractTerminations
