import React from "react"
import { Button, Skeleton } from "@mui/material"
import { Edit2, Lock, Unlock, Users, RotateCcw, UserPlus } from "lucide-react"
import { getDepartmentConfig } from "../accountsData"
import styles from "./AccountTable.module.scss"

const SKELETON_ROWS = [0, 1, 2, 3, 4]

const STATUS_META = {
  ACTIVE: {
    label: "Đang hoạt động",
    toneClass: styles.toneSuccess,
  },
  LOCKED: {
    label: "Tạm khóa",
    toneClass: styles.toneDanger,
  },
  UNVERIFIED: {
    label: "Chưa xác thực",
    toneClass: styles.toneWarning,
  },
  INACTIVE: {
    label: "Ngừng hoạt động",
    toneClass: styles.toneMuted,
  },
  DEACTIVATED: {
    label: "Đã vô hiệu hóa",
    toneClass: styles.toneMuted,
  },
}

/**
 * AccountTable - Bảng danh sách tài khoản các ban (chỉ giữ thông tin cốt lõi)
 */
function AccountTable({
  accounts,
  loading = false,
  error = null,
  hasActiveFilters = false,
  onRetry,
  onResetFilters,
  onCreateAccount,
  onNavigateToEdit,
  onToggleStatus,
}) {
  if (loading && (!accounts || accounts.length === 0)) {
    return (
      <div
        className={styles.skeletonStack}
        role="status"
        aria-live="polite"
        aria-label="Đang tải danh sách tài khoản"
      >
        {SKELETON_ROWS.map((row) => (
          <div key={row} className={styles.skeletonRow}>
            <Skeleton variant="text" width="75%" height={20} />
            <Skeleton variant="text" width="85%" height={20} />
            <Skeleton variant="text" width="70%" height={20} />
            <Skeleton variant="text" width="80%" height={20} />
            <Skeleton variant="rounded" width={110} height={24} />
            <Skeleton variant="rounded" width={76} height={30} />
          </div>
        ))}
      </div>
    )
  }

  if (error && (!accounts || accounts.length === 0)) {
    return (
      <div className={styles.stateBox} role="alert">
        <h3 className={styles.stateTitle}>Không thể tải danh sách tài khoản</h3>
        <p className={styles.stateDesc}>{error}</p>
        {onRetry && (
          <Button
            type="button"
            variant="outlined"
            size="small"
            startIcon={<RotateCcw size={15} />}
            className={styles.stateBtn}
            onClick={onRetry}
          >
            Thử lại
          </Button>
        )}
      </div>
    )
  }

  if (!accounts || accounts.length === 0) {
    return (
      <div className={styles.stateBox}>
        <div className={styles.emptyIconBox} aria-hidden="true">
          <Users size={24} />
        </div>
        <h3 className={styles.stateTitle}>
          {hasActiveFilters
            ? "Không tìm thấy tài khoản phù hợp"
            : "Chưa có tài khoản nào"}
        </h3>
        <p className={styles.stateDesc}>
          {hasActiveFilters
            ? "Thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc để xem toàn bộ danh sách."
            : "Tạo tài khoản đầu tiên cho cán bộ các ban để bắt đầu quản lý."}
        </p>
        {hasActiveFilters ? (
          <Button
            type="button"
            variant="outlined"
            size="small"
            className={styles.stateBtn}
            onClick={onResetFilters}
          >
            Xóa bộ lọc
          </Button>
        ) : (
          onCreateAccount && (
            <Button
              type="button"
              variant="contained"
              size="small"
              startIcon={<UserPlus size={16} />}
              className={styles.statePrimaryBtn}
              onClick={onCreateAccount}
            >
              Thêm tài khoản
            </Button>
          )
        )}
      </div>
    )
  }

  return (
    <div className={styles.tableContainer}>
      <table className={styles.accountTable} aria-label="Danh sách tài khoản các ban">
        <thead>
          <tr>
            <th scope="col" className={styles.thName}>Họ tên</th>
            <th scope="col" className={styles.thDept}>Phòng ban</th>
            <th scope="col" className={styles.thEmail}>Email</th>
            <th scope="col" className={styles.thPhone}>Số điện thoại</th>
            <th scope="col" className={styles.thStatus}>Trạng thái</th>
            <th scope="col" className={styles.thActions}>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => {
            const deptConfig = getDepartmentConfig(account.departmentId)
            const statusMeta = STATUS_META[account.status] || STATUS_META.ACTIVE
            const isLocked =
              account.status === "LOCKED" || account.status === "INACTIVE"

            return (
              <tr key={account.id} className={styles.tableRow}>
                <td className={styles.tdName}>
                  <span className={styles.userName}>{account.fullName || "—"}</span>
                </td>

                <td className={styles.tdDept}>
                  <span
                    className={styles.deptBadge}
                    style={{
                      color: deptConfig.color,
                      backgroundColor: deptConfig.bgColor,
                      borderColor: deptConfig.borderColor,
                    }}
                  >
                    <span
                      className={styles.deptDot}
                      style={{ backgroundColor: deptConfig.color }}
                      aria-hidden="true"
                    />
                    <span>{deptConfig.label}</span>
                  </span>
                </td>

                <td className={styles.tdEmail} title={account.email || ""}>
                  {account.email || "—"}
                </td>

                <td className={styles.tdPhone}>
                  {account.phone || "—"}
                </td>

                <td className={styles.tdStatus}>
                  <span className={`${styles.statusBadge} ${statusMeta.toneClass}`}>
                    <span className={styles.statusDot} aria-hidden="true" />
                    <span>{statusMeta.label}</span>
                  </span>
                </td>

                <td className={styles.tdActions}>
                  <div className={styles.actionButtonGroup}>
                    <button
                      type="button"
                      className={styles.actionIconBtn}
                      onClick={() => onNavigateToEdit(account)}
                      title="Cập nhật tài khoản"
                      aria-label={`Cập nhật tài khoản ${account.fullName}`}
                    >
                      <Edit2 size={15} />
                    </button>

                    <button
                      type="button"
                      className={`${styles.actionIconBtn} ${
                        isLocked ? styles.actionUnlockBtn : styles.actionLockBtn
                      }`}
                      onClick={() => onToggleStatus(account)}
                      title={isLocked ? "Mở khóa tài khoản" : "Tạm khóa tài khoản"}
                      aria-label={
                        isLocked
                          ? `Mở khóa tài khoản ${account.fullName}`
                          : `Tạm khóa tài khoản ${account.fullName}`
                      }
                    >
                      {isLocked ? <Unlock size={15} /> : <Lock size={15} />}
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default AccountTable
