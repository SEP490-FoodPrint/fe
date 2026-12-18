import React from "react"
import PropTypes from "prop-types"
import { Link } from "react-router-dom"
import {
  Building2,
  History,
  Link2,
  Settings2,
  UserPlus,
  Users,
} from "lucide-react"
import ROUTER from "src/router/ROUTER"
import { ROLES } from "src/constants/roles"
import { DEPARTMENT_CONFIGS } from "src/pages/SCHOOL/Administration/Accounts/accountsData"
import styles from "./SystemOverviewView.module.scss"

const COOKING_MODE_LABELS = {
  SEPARATE_BY_LOT: "Nấu riêng từng lô",
  COMBINE_LOTS: "Nấu gộp các lô",
}

const BATCH1_MODE_LABELS = {
  WEEKLY_AUTO: "Tự động theo tuần",
  DAILY_MANUAL: "Thủ công theo ngày",
}

const SCHOOL_STATUS_LABELS = {
  ACTIVE: { label: "Đang hoạt động", tone: "pillOk" },
  SUSPENDED: { label: "Tạm dừng", tone: "pillWarn" },
  INACTIVE: { label: "Ngừng hoạt động", tone: "pillMuted" },
}

const formatDateShort = iso => {
  if (!iso) return ""
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

const formatAuditDateTime = iso => {
  if (!iso) return ""
  return new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

const countDepartmentUsers = (byRole = [], roleKey) => {
  const aliases = [roleKey]
  if (roleKey === ROLES.SCHOOL_NUTRITION_OFFICER) {
    aliases.push("SCHOOL_HEALTH_OFFICER")
  }
  if (roleKey === ROLES.INGREDIENT_MANAGEMENT) {
    aliases.push("INGREDIENT_MANAGEMENT_DEPARTMENT")
  }
  return byRole
    .filter(row => aliases.includes(row.roleCode))
    .reduce((sum, row) => sum + (row.count || 0), 0)
}

export default function SystemOverviewView({
  school,
  system,
  blockchainPolicy,
  auditLogs,
}) {
  const profile = system?.schoolProfile || null
  const accounts = system?.accounts || null
  const structure = system?.structure || null
  const audit7dCount = system?.audit7dCount ?? null

  const departmentRows = DEPARTMENT_CONFIGS.map(dept => ({
    ...dept,
    count: countDepartmentUsers(accounts?.byRole || [], dept.roleKey),
  }))
  const maxDeptCount = Math.max(1, ...departmentRows.map(d => d.count))
  const emptyDeptCount = departmentRows.filter(d => d.count === 0).length

  const schoolStatus =
    SCHOOL_STATUS_LABELS[profile?.status] || SCHOOL_STATUS_LABELS.ACTIVE

  const bcCurrent = blockchainPolicy?.current
  const bcScheduled = blockchainPolicy?.scheduled
  const bcLabel = !blockchainPolicy
    ? "—"
    : !blockchainPolicy.systemEnabled
      ? "Hệ thống tạm dừng"
      : bcCurrent?.enabled
        ? "Đang ghi"
        : "Đang tắt"

  return (
    <div className={styles.wrap}>
      {/* 1. Dải chỉ số tổng quan hệ thống nhà trường */}
      <section
        className={styles.kpiGrid}
        aria-label="Chỉ số hệ thống nhà trường"
      >
        <Link to={ROUTER.SCHOOL_ADMINISTRATION} className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>Tài khoản nhân sự</span>
            <span className={styles.kpiIcon} aria-hidden="true">
              <Users size={17} />
            </span>
          </div>
          <div className={styles.kpiValue}>
            <strong>{accounts?.total ?? "—"}</strong>
            <span>tài khoản</span>
          </div>
          <span className={styles.kpiSub}>
            {accounts
              ? `${accounts.active} hoạt động · ${accounts.locked} khóa${accounts.unverified > 0 ? ` · ${accounts.unverified} chờ xác thực` : ""}`
              : "Chưa có dữ liệu tài khoản"}
          </span>
        </Link>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>Quy mô trường học</span>
            <span className={styles.kpiIcon} aria-hidden="true">
              <Building2 size={17} />
            </span>
          </div>
          <div className={styles.kpiValue}>
            <strong>{structure?.classCount ?? "—"}</strong>
            <span>lớp đang hoạt động</span>
          </div>
          <span className={styles.kpiSub}>
            {structure
              ? `${structure.gradeCount} khối · ${structure.registeredPortions.toLocaleString("vi-VN")} suất đăng ký`
              : "Chưa có dữ liệu lớp học"}
          </span>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>Cấu hình vận hành</span>
            <span className={styles.kpiIcon} aria-hidden="true">
              <Settings2 size={17} />
            </span>
          </div>
          <div className={styles.kpiValue}>
            <strong>{structure?.activeMealCount ?? "—"}</strong>
            <span>bữa ăn đang bật</span>
          </div>
          <span className={styles.kpiSub}>
            {structure
              ? `${structure.configuredWindows ?? 0}/6 mốc quy trình${profile?.cookingMode ? ` · ${COOKING_MODE_LABELS[profile.cookingMode] || profile.cookingMode}` : ""}`
              : "Chưa cấu hình"}
          </span>
        </div>

        <Link to={ROUTER.SCHOOL_BLOCKCHAIN_POLICY} className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>Blockchain &amp; Giám sát</span>
            <span className={styles.kpiIcon} aria-hidden="true">
              <Link2 size={17} />
            </span>
          </div>
          <div className={styles.kpiValue}>
            <strong
              className={
                bcCurrent?.enabled && blockchainPolicy?.systemEnabled
                  ? styles.kpiStatusValue
                  : styles.kpiStatusMuted
              }
            >
              {bcLabel}
            </strong>
          </div>
          <span className={styles.kpiSub}>
            {audit7dCount !== null
              ? `${audit7dCount} thao tác hệ thống trong 7 ngày`
              : "Kiểm tra nhật ký thao tác"}
          </span>
        </Link>
      </section>

      {/* 2. Phân bổ tài khoản bộ phận & Hồ sơ hệ thống trường */}
      <section className={styles.mainGrid}>
        <article className={styles.card}>
          <div className={styles.cardHead}>
            <div>
              <h2>Phân bổ tài khoản theo bộ phận</h2>
              <p>Cơ cấu 6 ban vận hành trong hệ thống trường học</p>
            </div>
            <Link to={ROUTER.SCHOOL_ADMINISTRATION} className={styles.headLink}>
              Quản lý →
            </Link>
          </div>

          <div className={styles.deptList}>
            {departmentRows.map(dept => (
              <div key={dept.id} className={styles.deptRow}>
                <div className={styles.deptMeta}>
                  <span className={styles.deptName}>
                    <span
                      className={styles.deptDot}
                      style={{ backgroundColor: dept.color }}
                      aria-hidden="true"
                    />
                    {dept.label}
                  </span>
                  <span className={styles.deptRight}>
                    {dept.count === 0 && (
                      <span className={styles.emptyRoleBadge}>Chưa có</span>
                    )}
                    <strong>{dept.count}</strong>
                  </span>
                </div>
                <div className={styles.progressTrack} aria-hidden="true">
                  <div
                    className={styles.progressFill}
                    style={{
                      width: `${Math.round((dept.count / maxDeptCount) * 100)}%`,
                      backgroundColor: dept.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className={styles.accountFooter}>
            <span>
              {emptyDeptCount > 0
                ? `${emptyDeptCount} bộ phận chưa được cấp tài khoản.`
                : "Đủ 6 bộ phận đều đã có tài khoản hoạt động."}
            </span>
            <Link to={ROUTER.SCHOOL_ACCOUNT_CREATE} className={styles.headLink}>
              + Tạo tài khoản mới
            </Link>
          </div>
        </article>

        <article className={styles.card}>
          <div className={styles.cardHead}>
            <div>
              <h2>Thông tin &amp; Cấu hình hệ thống trường</h2>
              <p>Thiết lập nền tảng áp dụng cho toàn bộ đơn vị</p>
            </div>
            <Link
              to={ROUTER.SCHOOL_BLOCKCHAIN_POLICY}
              className={styles.headLink}
            >
              Blockchain →
            </Link>
          </div>

          <dl className={styles.configList}>
            <div className={styles.configRow}>
              <dt>Đơn vị</dt>
              <dd>
                {school?.name || "—"}
                {profile?.code ? ` (${profile.code})` : ""}
              </dd>
            </div>
            <div className={styles.configRow}>
              <dt>Trạng thái hệ thống</dt>
              <dd>
                <span className={`${styles.pill} ${styles[schoolStatus.tone]}`}>
                  {schoolStatus.label}
                </span>
              </dd>
            </div>
            <div className={styles.configRow}>
              <dt>Niên khóa hiện hành</dt>
              <dd>
                {structure?.academicYear ? (
                  <>
                    {structure.academicYear.academicYear}
                    <span className={styles.subNote}>
                      {formatDateShort(structure.academicYear.startDate)} –{" "}
                      {formatDateShort(structure.academicYear.endDate)}
                    </span>
                  </>
                ) : (
                  "Chưa thiết lập"
                )}
              </dd>
            </div>
            <div className={styles.configRow}>
              <dt>Chế độ nấu</dt>
              <dd>
                {profile?.cookingMode
                  ? COOKING_MODE_LABELS[profile.cookingMode] ||
                    profile.cookingMode
                  : "Chưa thiết lập"}
              </dd>
            </div>
            <div className={styles.configRow}>
              <dt>Nhập hàng đồ tươi</dt>
              <dd>
                {profile?.batch1OrderMode
                  ? BATCH1_MODE_LABELS[profile.batch1OrderMode] ||
                    profile.batch1OrderMode
                  : "—"}
                {profile?.supplyAutoSend && (
                  <span className={styles.subNote}>
                    Tự động gửi đơn đúng mốc BGH
                  </span>
                )}
              </dd>
            </div>
            <div className={styles.configRow}>
              <dt>Ghi bằng chứng Blockchain</dt>
              <dd>
                {bcCurrent ? (
                  <>
                    <span
                      className={`${styles.pill} ${bcCurrent.enabled ? styles.pillOk : styles.pillMuted}`}
                    >
                      {bcCurrent.enabled ? "Đang bật" : "Đang tắt"}
                    </span>
                    {bcScheduled && (
                      <span className={styles.subNote}>
                        Dự kiến {bcScheduled.enabled ? "bật" : "tắt"} từ{" "}
                        {formatDateShort(bcScheduled.effectiveFrom)}
                      </span>
                    )}
                  </>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            {(profile?.address || profile?.phone || profile?.email) && (
              <div className={styles.configRow}>
                <dt>Liên hệ trường</dt>
                <dd>
                  {[profile.phone, profile.email].filter(Boolean).join(" · ") ||
                    "—"}
                  {profile.address && (
                    <span className={styles.subNote}>{profile.address}</span>
                  )}
                </dd>
              </div>
            )}
          </dl>
        </article>
      </section>

      {/* 3. Nhật ký thao tác gần đây */}
      <article className={styles.card}>
        <div className={styles.cardHead}>
          <div>
            <h2>Hoạt động hệ thống gần đây</h2>
            <p>
              {auditLogs?.total
                ? `${auditLogs.total.toLocaleString("vi-VN")} bản ghi nhật ký thao tác của trường`
                : "Theo dõi các thay đổi cấu hình, tài khoản và dữ liệu nghiệp vụ"}
            </p>
          </div>
          <Link to={ROUTER.SCHOOL_AUDIT_LOGS} className={styles.headLink}>
            Xem tất cả →
          </Link>
        </div>

        {auditLogs?.items?.length ? (
          <div className={styles.auditList}>
            {auditLogs.items.map(entry => (
              <div key={entry.id} className={styles.auditRow}>
                <div className={styles.auditMain}>
                  <span className={styles.auditSummary}>{entry.summary}</span>
                  <div className={styles.auditMeta}>
                    <span className={styles.auditAction}>
                      {entry.actionLabel || entry.action}
                    </span>
                    {entry.entityTypeLabel && (
                      <span>{entry.entityTypeLabel}</span>
                    )}
                    {entry.entityCode && <span>{entry.entityCode}</span>}
                    <span>
                      {entry.actor?.fullName || "Hệ thống"}
                      {entry.actorRoleLabel ? ` (${entry.actorRoleLabel})` : ""}
                    </span>
                  </div>
                </div>
                <time
                  className={styles.auditTime}
                  dateTime={entry.occurredAt}
                >
                  {formatAuditDateTime(entry.occurredAt)}
                </time>
              </div>
            ))}
          </div>
        ) : (
          <p className={styles.emptyText}>
            Chưa có thao tác nào được ghi nhận gần đây.
          </p>
        )}
      </article>

      {/* 4. Lối tắt quản trị */}
      <section className={styles.shortcutGrid} aria-label="Lối tắt quản trị">
        <Link to={ROUTER.SCHOOL_ACCOUNT_CREATE} className={styles.shortcut}>
          <span className={styles.kpiIcon} aria-hidden="true">
            <UserPlus size={18} />
          </span>
          <div>
            <strong>Cấp tài khoản nhân sự</strong>
            <small>Tạo tài khoản cho 6 ban chuyên trách của trường</small>
          </div>
        </Link>
        <Link to={ROUTER.SCHOOL_AUDIT_LOGS} className={styles.shortcut}>
          <span className={styles.kpiIcon} aria-hidden="true">
            <History size={18} />
          </span>
          <div>
            <strong>Tra cứu nhật ký thao tác</strong>
            <small>Kiểm tra lịch sử thay đổi theo tài khoản &amp; ngày</small>
          </div>
        </Link>
        <Link to={ROUTER.SCHOOL_BLOCKCHAIN_POLICY} className={styles.shortcut}>
          <span className={styles.kpiIcon} aria-hidden="true">
            <Link2 size={18} />
          </span>
          <div>
            <strong>Chính sách ghi Blockchain</strong>
            <small>Xem trạng thái hoặc đặt lịch bật/tắt theo tuần</small>
          </div>
        </Link>
      </section>
    </div>
  )
}

SystemOverviewView.propTypes = {
  school: PropTypes.object,
  system: PropTypes.object,
  blockchainPolicy: PropTypes.object,
  auditLogs: PropTypes.object,
}
