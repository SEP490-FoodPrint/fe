import React, { useContext, useEffect, useState } from "react"
import { Alert, AlertTitle, Button, IconButton } from "@mui/material"
import { X } from "lucide-react"
import { Link } from "react-router-dom"
import { ROLES } from "src/constants/roles"
import { StoreContext } from "src/contexts"
import ROUTER from "src/router/ROUTER"
import ContractTerminationService from "src/services/ContractTerminationService"
import styles from "./TerminationNotices.module.scss"

const VIEWERS = [
  ROLES.SCHOOL_MANAGEMENT_BOARD,
  ROLES.SCHOOL_NUTRITION_OFFICER,
  ROLES.INGREDIENT_MANAGEMENT,
]
// Ban quản lý nguyên liệu chỉ xem, không chọn nguyên liệu thay thế.
const MAPPERS = [ROLES.SCHOOL_MANAGEMENT_BOARD, ROLES.SCHOOL_NUTRITION_OFFICER]
const SHOWN_ITEMS = 5

/**
 * Cảnh báo chấm dứt hợp đồng cho BGH, nhân viên dinh dưỡng và Ban quản lý nguyên liệu: lúc đang chờ và sau khi
 * hợp đồng kết thúc.
 * Nút X tắt cảnh báo cho riêng người bấm.
 */
function TerminationNotices() {
  const { userStore } = useContext(StoreContext)
  const role = userStore?.user?.role
  const visible = VIEWERS.includes(role)
  const canMap = MAPPERS.includes(role)
  const [notices, setNotices] = useState([])
  const [expanded, setExpanded] = useState({})

  useEffect(() => {
    if (!visible) return undefined
    const controller = new AbortController()
    ContractTerminationService.notices(controller.signal)
      .then(response => {
        if (!controller.signal.aborted) setNotices(response.data || [])
      })
      .catch(() => {})
    return () => controller.abort()
  }, [visible])

  const dismiss = async id => {
    setNotices(previous => previous.filter(item => item.id !== id))
    try {
      await ContractTerminationService.dismiss(id)
    } catch {
      // Lỗi đã được thông báo chung; lần tải sau cảnh báo hiện lại.
    }
  }

  if (!visible || !notices.length) return null
  return (
    <div className={styles.stack}>
      {notices.map(item => {
        const open = expanded[item.id]
        const items = open ? item.items : item.items.slice(0, SHOWN_ITEMS)
        return (
          <Alert
            key={`${item.id}-${item.stage}`}
            severity={
              item.stage === "PENDING" && item.urgent ? "error" : "warning"
            }
            className={styles.notice}
            action={
              // Cảnh báo sắp bán trú trở lại tự hết khi đủ việc, không tắt tay.
              item.stage === "RESUME" ? null : (
                <IconButton
                  aria-label="Tắt cảnh báo"
                  size="small"
                  onClick={() => dismiss(item.id)}
                >
                  <X size={16} />
                </IconButton>
              )
            }
          >
            <AlertTitle>{item.title}</AlertTitle>
            <p className={styles.message}>{item.message}</p>
            {items.length > 0 && (
              <ul className={styles.items}>
                {items.map(line => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
            <div className={styles.actions}>
              {item.items.length > SHOWN_ITEMS && (
                <Button
                  size="small"
                  onClick={() =>
                    setExpanded(previous => ({ ...previous, [item.id]: !open }))
                  }
                >
                  {open
                    ? "Thu gọn"
                    : `Xem thêm ${item.items.length - SHOWN_ITEMS} dòng`}
                </Button>
              )}
              <Button
                size="small"
                component={Link}
                to={ROUTER.SCHOOL_CONTRACT_TERMINATION_DETAIL.replace(
                  ":id",
                  item.id,
                )}
              >
                {item.stage === "PENDING" && canMap
                  ? "Chọn nguyên liệu thay thế"
                  : "Xem chi tiết"}
              </Button>
            </div>
          </Alert>
        )
      })}
    </div>
  )
}

export default TerminationNotices
