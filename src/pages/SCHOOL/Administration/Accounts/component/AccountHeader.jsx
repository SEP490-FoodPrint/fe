import React from "react"
import { Button } from "@mui/material"
import { UserPlus } from "lucide-react"
import styles from "./AccountHeader.module.scss"

/**
 * AccountHeader - Tiêu đề và hành động chính của trang Quản lý tài khoản các ban
 */
function AccountHeader({ onCreateAccount }) {
  return (
    <header className={styles.headerContainer}>
      <div className={styles.titleArea}>
        <h1 className={styles.mainTitle}>Quản lý tài khoản các ban</h1>
        <p className={styles.subDescription}>
          Quản lý thông tin và trạng thái hoạt động tài khoản các ban trong trường.
        </p>
      </div>

      <Button
        type="button"
        variant="contained"
        color="primary"
        startIcon={<UserPlus size={18} aria-hidden="true" />}
        className={styles.addBtn}
        onClick={onCreateAccount}
      >
        Thêm tài khoản
      </Button>
    </header>
  )
}

export default AccountHeader
