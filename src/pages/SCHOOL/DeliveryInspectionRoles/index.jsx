import React, { useEffect, useState, useMemo } from "react"
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material"
import { NO_DATA_TEXT } from "src/constants/ui"
import notice from "src/components/Notice"
import SchoolService from "src/services/SchoolService"
import InspectionTierIntro from "./component/InspectionTierIntro"
import InspectionRoleTierTable from "./component/InspectionRoleTierTable"
import InspectionTierActions from "./component/InspectionTierActions"
import {
  TIER_KEYS,
  DEFAULT_TIER_CONFIG,
} from "./component/inspectionTierConfig"
import { ShieldCheck } from "lucide-react"
import { PageTitleBar, listToolbarStyles as lt } from "src/components/ListToolbar"
import "./style.scss"

function DeliveryInspectionRoles() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [configured, setConfigured] = useState(false)
  const [roles, setRoles] = useState([])
  const [initialRoles, setInitialRoles] = useState([])
  const [confirmOpen, setConfirmOpen] = useState(false)

  // 1. Tải cấu hình từ Backend
  const fetchConfig = async () => {
    setLoading(true)
    setError("")
    try {
      const res = await SchoolService.getDeliveryInspectionRoles()
      const data = res?.data || {}
      const loadedRoles = Array.isArray(data.roles) ? data.roles : []
      setRoles(loadedRoles)
      setInitialRoles(loadedRoles)
      setConfigured(Boolean(data.configured))
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        "Không thể tải cấu hình nhóm duyệt. Vui lòng thử lại."
      setError(msg)
      notice({ msg, isSuccess: false })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchConfig()
  }, [])

  // 2. Xử lý thay đổi nhóm duyệt cho một vai trò
  const handleChangeRoleTier = (roleCode, newTier) => {
    setRoles(prevRoles => {
      if (newTier === TIER_KEYS.PRIMARY) {
        // Tự động chuyển role PRIMARY cũ về REQUIRED để luôn có đúng 1 PRIMARY
        return prevRoles.map(role => {
          if (role.roleCode === roleCode) {
            return { ...role, tier: TIER_KEYS.PRIMARY }
          }
          if (role.tier === TIER_KEYS.PRIMARY) {
            return { ...role, tier: TIER_KEYS.REQUIRED }
          }
          return role
        })
      }

      return prevRoles.map(role => {
        if (role.roleCode === roleCode) {
          return { ...role, tier: newTier }
        }
        return role
      })
    })
  }

  // 3. Khôi phục mặc định
  const handleResetToDefault = () => {
    setRoles(prevRoles =>
      prevRoles.map(role => {
        const defaultItem = DEFAULT_TIER_CONFIG.find(
          d => d.roleCode === role.roleCode,
        )
        return {
          ...role,
          tier: defaultItem ? defaultItem.tier : role.tier,
        }
      }),
    )
  }

  // 4. Kiểm tra thay đổi (isDirty)
  const isDirty = useMemo(() => {
    if (roles.length !== initialRoles.length) return false
    return roles.some((r, index) => {
      const init = initialRoles[index]
      return init && r.tier !== init.tier
    })
  }, [roles, initialRoles])

  // 5. Kiểm tra tính hợp lệ (đúng 1 PRIMARY)
  const validationError = useMemo(() => {
    const editableRoles = roles.filter(r => r.editable !== false)
    const primaryCount = editableRoles.filter(
      r => r.tier === TIER_KEYS.PRIMARY,
    ).length
    if (primaryCount === 0) {
      return "Chọn một vai trò duyệt chính để lưu cấu hình."
    }
    if (primaryCount > 1) {
      return "Chỉ được chọn một vai trò duyệt chính."
    }
    return ""
  }, [roles])

  // 6. Thực hiện lưu cấu hình
  const handleConfirmSave = async () => {
    setConfirmOpen(false)
    setSaving(true)

    try {
      // Chỉ gửi 3 role editable lên server (loại trừ PARENTS_COMMITTEE)
      const payload = roles
        .filter(r => r.editable !== false)
        .map(r => ({
          roleCode: r.roleCode,
          tier: r.tier,
        }))

      const res = await SchoolService.updateDeliveryInspectionRoles(payload)
      const data = res?.data || {}
      const savedRoles = Array.isArray(data.roles) ? data.roles : roles

      setRoles(savedRoles)
      setInitialRoles(savedRoles)
      setConfigured(true)
      notice({
        msg: "Đã lưu người duyệt nguyên liệu",
      })
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        "Không thể lưu cấu hình. Vui lòng thử lại."
      notice({ msg, isSuccess: false })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="deliveryInspectionRolesPage">
      <PageTitleBar icon={<ShieldCheck size={20} />} title="Phân quyền duyệt nguyên liệu" />

      {loading ? (
        <div className="configurationStatus" role="status">
          <CircularProgress size={24} aria-label="Đang tải cấu hình" />
        </div>
      ) : error ? (
        <div className="configurationStatus">
          <Alert severity="error">{error}</Alert>
          <Button variant="outlined" onClick={fetchConfig}>Thử lại</Button>
        </div>
      ) : roles.length === 0 ? (
        <div className="configurationStatus">
          <p>{NO_DATA_TEXT}</p>
          <Button variant="outlined" onClick={fetchConfig}>Thử lại</Button>
        </div>
      ) : (
        <>
          <section className="configurationPanel" aria-labelledby="inspection-groups-title">
            <header className="configurationHeader">
              <h2 id="inspection-groups-title">Nhóm duyệt theo vai trò</h2>
              {!configured && <p>Đang dùng cấu hình mặc định</p>}
            </header>

            <InspectionRoleTierTable
              roles={roles}
              onChangeTier={handleChangeRoleTier}
              saving={saving}
            />

            <InspectionTierActions
              onReset={handleResetToDefault}
              onSave={() => setConfirmOpen(true)}
              isDirty={isDirty}
              saving={saving}
              validationError={validationError}
            />
          </section>
          <div className="helpContainer">
            <InspectionTierIntro />
          </div>
        </>
      )}

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        aria-labelledby="confirm-save-dialog-title"
        aria-describedby="confirm-save-dialog-description"
      >
        <DialogTitle id="confirm-save-dialog-title">
          Lưu cấu hình duyệt?
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="confirm-save-dialog-description">
            Cấu hình mới áp dụng cho các đợt giao có xe đến sau khi lưu.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ padding: "var(--space-3) var(--space-4)" }}>
          <Button onClick={() => setConfirmOpen(false)} color="inherit" autoFocus>
            Hủy
          </Button>
          <Button
            onClick={handleConfirmSave}
            variant="contained"
            color="primary"
          >
            Đồng ý lưu
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default DeliveryInspectionRoles
