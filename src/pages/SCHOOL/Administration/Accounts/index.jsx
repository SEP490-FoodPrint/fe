import React, { useState, useMemo, useEffect, useCallback } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import ROUTER from "src/router/ROUTER"
import STORAGE, { getStorage } from "src/lib/storage"
import UserService from "src/services/UserService"
import notice from "src/components/Notice"
import AccountHeader from "./component/AccountHeader"
import AccountFilters from "./component/AccountFilters"
import AccountTable from "./component/AccountTable"
import AccountPagination from "./component/AccountPagination"
import ConfirmDialog from "./component/ConfirmDialog"
import { getStoredAccounts, saveStoredAccounts } from "./accountsData"
import styles from "./index.module.scss"

const PAGE_SIZE = 10

const ROLE_TO_DEPT = {
  SCHOOL_MANAGEMENT_BOARD: "BGH",
  SCHOOL_NUTRITION_OFFICER: "Y_TE",
  SCHOOL_HEALTH_OFFICER: "Y_TE",
  SCHOOL_KITCHEN_STAFF: "BEP",
  HOMEROOM_TEACHER: "GVCN",
  PARENTS_COMMITTEE: "PHU_HUYNH",
  INGREDIENT_MANAGEMENT: "QUAN_LY_NGUYEN_LIEU",
  INGREDIENT_MANAGEMENT_DEPARTMENT: "QUAN_LY_NGUYEN_LIEU",
}

const ALLOWED_STAFF_ROLES = new Set(Object.keys(ROLE_TO_DEPT))

function mapApiUser(u) {
  const roleCode = u.roleCode || u.Role?.code || ""
  return {
    id: u.id,
    code: u.username || `TK-${(u.id || "").slice(0, 6).toUpperCase()}`,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone || "",
    roleCode,
    departmentId: ROLE_TO_DEPT[roleCode] || "BGH",
    status: u.status || "ACTIVE",
    schoolId: u.schoolId,
  }
}

function Accounts() {
  const navigate = useNavigate()
  const location = useLocation()

  const [accounts, setAccounts] = useState(() => getStoredAccounts())
  const [isLoading, setIsLoading] = useState(false)
  const [apiError, setApiError] = useState(null)

  const loadAccounts = useCallback(async () => {
    const userInfo = getStorage(STORAGE.USER_INFO)
    const schoolId = userInfo?.schoolId
    if (!schoolId) {
      setAccounts(getStoredAccounts())
      setApiError(null)
      return
    }
    setIsLoading(true)
    setApiError(null)
    try {
      const res = await UserService.getSchoolAccounts(schoolId, { page: 1, limit: 100 })
      const items = res?.data?.items || res?.items || []
      const staffUsers = items
        .filter((u) => {
          const code = u.roleCode || u.Role?.code || ""
          return code !== "SCHOOL_ADMINISTRATION" && (ALLOWED_STAFF_ROLES.has(code) || !code)
        })
        .map(mapApiUser)
      setAccounts(staffUsers)
      saveStoredAccounts(staffUsers)
    } catch (err) {
      console.warn("Chưa kết nối API Backend hoặc rỗng, hiển thị danh sách hiện tại:", err)
      const fallback = getStoredAccounts()
      setAccounts(fallback)
      if (fallback.length === 0) {
        setApiError(err?.message || "Vui lòng thử lại sau ít phút.")
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAccounts()
  }, [loadAccounts])

  useEffect(() => {
    if (location.state?.toastMessage) {
      notice({
        msg: location.state.toastMessage,
        type: location.state.toastType || "success",
      })
      window.history.replaceState({}, document.title)
    }
  }, [location.state])

  const [searchTerm, setSearchTerm] = useState("")
  const [departmentFilter, setDepartmentFilter] = useState("ALL")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [currentPage, setCurrentPage] = useState(1)
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    type: "LOCK",
    account: null,
  })

  const statusCounts = useMemo(() => {
    let active = 0
    let locked = 0
    let unverified = 0
    for (const acc of accounts) {
      if (acc.status === "ACTIVE") active += 1
      else if (acc.status === "LOCKED" || acc.status === "INACTIVE") locked += 1
      else if (acc.status === "UNVERIFIED") unverified += 1
    }
    return {
      total: accounts.length,
      active,
      locked,
      unverified,
    }
  }, [accounts])

  const filteredAccounts = useMemo(() => {
    const query = searchTerm.toLowerCase().trim()
    return accounts.filter((acc) => {
      if (query) {
        const matchName = acc.fullName?.toLowerCase().includes(query)
        const matchEmail = acc.email?.toLowerCase().includes(query)
        const matchPhone = acc.phone?.toLowerCase().includes(query)
        if (!matchName && !matchEmail && !matchPhone) {
          return false
        }
      }

      if (departmentFilter !== "ALL" && acc.departmentId !== departmentFilter) {
        return false
      }

      if (statusFilter === "LOCKED") {
        if (acc.status !== "LOCKED" && acc.status !== "INACTIVE") return false
      } else if (statusFilter !== "ALL" && acc.status !== statusFilter) {
        return false
      }

      return true
    })
  }, [accounts, searchTerm, departmentFilter, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / PAGE_SIZE))

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

  const paginatedAccounts = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE
    return filteredAccounts.slice(startIndex, startIndex + PAGE_SIZE)
  }, [filteredAccounts, currentPage])

  const hasActiveFilters =
    Boolean(searchTerm.trim()) || departmentFilter !== "ALL" || statusFilter !== "ALL"

  const handleSearchChange = (val) => {
    setSearchTerm(val)
    setCurrentPage(1)
  }

  const handleDepartmentChange = (deptId) => {
    setDepartmentFilter(deptId)
    setCurrentPage(1)
  }

  const handleStatusChange = (status) => {
    setStatusFilter(status)
    setCurrentPage(1)
  }

  const handleResetFilters = () => {
    setSearchTerm("")
    setDepartmentFilter("ALL")
    setStatusFilter("ALL")
    setCurrentPage(1)
  }

  const handleNavigateToCreate = () => {
    navigate(ROUTER.SCHOOL_ACCOUNT_CREATE || "/school/administration/accounts/create")
  }

  const handleNavigateToEdit = (account) => {
    const editUrl = ROUTER.SCHOOL_ACCOUNT_EDIT
      ? ROUTER.SCHOOL_ACCOUNT_EDIT.replace(":id", account.id)
      : `/school/administration/accounts/${account.id}/edit`
    navigate(editUrl, { state: { account } })
  }

  const handlePromptToggleStatus = (account) => {
    const isLocked = account.status === "LOCKED" || account.status === "INACTIVE"
    setConfirmDialog({
      isOpen: true,
      type: isLocked ? "UNLOCK" : "LOCK",
      account,
    })
  }

  const handleConfirmToggleStatus = async (account, type) => {
    const userInfo = getStorage(STORAGE.USER_INFO)
    const schoolId = userInfo?.schoolId
    const newStatus = type === "LOCK" ? "LOCKED" : "ACTIVE"

    try {
      if (schoolId) {
        await UserService.toggleAccountStatus(schoolId, account.id, newStatus)
      }
      const updated = accounts.map((acc) =>
        acc.id === account.id ? { ...acc, status: newStatus } : acc
      )
      setAccounts(updated)
      saveStoredAccounts(updated)
      notice({
        msg:
          type === "LOCK"
            ? `Đã khóa tài khoản ${account.fullName}`
            : `Đã mở khóa tài khoản ${account.fullName}`,
        type: type === "LOCK" ? "warning" : "success",
      })
    } catch (err) {
      console.error("Lỗi khi thay đổi trạng thái tài khoản:", err)
      notice({
        msg: err?.message || "Không thể thay đổi trạng thái tài khoản. Vui lòng thử lại.",
        isSuccess: false,
      })
    }
  }

  return (
    <div className={styles.accountsPageContainer}>
      <AccountHeader onCreateAccount={handleNavigateToCreate} />

      <section className={styles.surface} aria-label="Danh sách tài khoản các ban">
        <AccountFilters
          searchTerm={searchTerm}
          onSearchChange={handleSearchChange}
          departmentFilter={departmentFilter}
          onDepartmentChange={handleDepartmentChange}
          statusFilter={statusFilter}
          onStatusChange={handleStatusChange}
          onResetFilters={handleResetFilters}
          statusCounts={statusCounts}
          totalResults={filteredAccounts.length}
        />

        <AccountTable
          accounts={paginatedAccounts}
          loading={isLoading}
          error={apiError}
          hasActiveFilters={hasActiveFilters}
          onRetry={loadAccounts}
          onResetFilters={handleResetFilters}
          onCreateAccount={handleNavigateToCreate}
          onNavigateToEdit={handleNavigateToEdit}
          onToggleStatus={handlePromptToggleStatus}
        />

        <AccountPagination
          currentPage={currentPage}
          pageSize={PAGE_SIZE}
          totalItems={filteredAccounts.length}
          onPageChange={setCurrentPage}
        />
      </section>

      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        type={confirmDialog.type}
        account={confirmDialog.account}
        onClose={() =>
          setConfirmDialog({ isOpen: false, type: "LOCK", account: null })
        }
        onConfirm={handleConfirmToggleStatus}
      />
    </div>
  )
}

export default Accounts
