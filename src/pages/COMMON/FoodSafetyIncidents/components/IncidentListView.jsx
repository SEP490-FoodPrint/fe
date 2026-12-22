import React from "react"
import PropTypes from "prop-types"
import { Link, useNavigate } from "react-router-dom"
import { Button } from "@mui/material"
import {
  AddOutlined,
  CheckCircleOutlineOutlined,
  ChevronRight,
  ErrorOutlineOutlined,
  InboxOutlined,
  ReplayOutlined,
  ReportProblemOutlined,
} from "@mui/icons-material"
import {
  formatCode,
  formatDateTimeVi,
  formatDateVi,
  getForwardingStatusMeta,
  getIncidentStatusMeta,
  INCIDENT_SOURCE_LABELS,
  INCIDENT_STATUS,
  INCIDENT_STATUS_META,
} from "src/services/FoodSafetyIncidentService"
import IncidentStatusBadge from "./IncidentStatusBadge"
import SchoolAlertsPanel from "./SchoolAlertsPanel"
import { ShieldAlert, PlusCircle } from "lucide-react"
import {
  InlineSelect,
  PageTitleBar,
} from "src/components/ListToolbar"
import styles from "../FoodSafetyIncidents.module.scss"

const SKELETON_ROWS = [0, 1, 2, 3, 4]

// Hồ sơ chỉ tới đơn vị ATTP sau khi trường chuyển, nên ATTP không có hai trạng thái này.
const SCHOOL_ONLY_STATUSES = [
  INCIDENT_STATUS.PENDING_SCHOOL_REVIEW,
  INCIDENT_STATUS.CANCELLED_BY_SCHOOL,
]

function buildStatusOptions(isAuthority) {
  return [
    { value: "", label: "Tất cả" },
    ...Object.entries(INCIDENT_STATUS_META)
      .filter(([value]) => !isAuthority || !SCHOOL_ONLY_STATUSES.includes(value))
      .map(([value, meta]) => ({ value, label: meta.shortLabel })),
  ]
}

function ListTabs({ items, value, onChange, ariaLabel }) {
  return (
    <div className={styles.tabBar} role="tablist" aria-label={ariaLabel}>
      {items.map(item => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={value === item.id}
          className={`${styles.tabBtn} ${value === item.id ? styles.tabBtnActive : ""}`}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

ListTabs.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
    }),
  ).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  ariaLabel: PropTypes.string.isRequired,
}

function ListPager({ pagination, loading, onPageChange }) {
  if (pagination.page <= 1 && !pagination.hasNext) return null
  return (
    <nav className={styles.paginationFooter} aria-label="Phân trang">
      <span className={styles.paginationInfo}>Trang {pagination.page}</span>
      <div className={styles.paginationActions}>
        <Button
          type="button"
          variant="outlined"
          size="small"
          disabled={pagination.page <= 1 || loading}
          onClick={() => onPageChange(pagination.page - 1)}
        >
          Trang trước
        </Button>
        <Button
          type="button"
          variant="outlined"
          size="small"
          disabled={!pagination.hasNext || loading}
          onClick={() => onPageChange(pagination.page + 1)}
        >
          Trang sau
        </Button>
      </div>
    </nav>
  )
}

ListPager.propTypes = {
  pagination: PropTypes.shape({
    page: PropTypes.number,
    hasNext: PropTypes.bool,
  }).isRequired,
  loading: PropTypes.bool,
  onPageChange: PropTypes.func.isRequired,
}

function IncidentListView({
  basePath,
  isAuthority,
  isBgh,
  canReport,
  activeTab,
  onTabChange,
  incidents,
  incidentsPagination,
  incidentsLoading,
  incidentsError,
  statusFilter,
  onStatusFilterChange,
  onIncidentsPageChange,
  onRetryIncidents,
  reports,
  reportsPagination,
  reportsLoading,
  reportsError,
  receivingReportId,
  receivedReportIds = [],
  onReceiveReport,
  onReportsPageChange,
  onRetryReports,
  onOpenReportDialog,
}) {
  const navigate = useNavigate()

  const handleRowClick = (event, url) => {
    if (event.target.closest("a, button")) return
    if (window.getSelection?.()?.toString()) return
    navigate(url)
  }

  const pageTitle = isBgh
    ? "Quản Lý Báo Cáo Ngộ Độc"
    : "Báo Cáo Ngộ Độc"

  const tabs = isAuthority
    ? [
        { id: "incidents", label: "Hồ sơ" },
        { id: "reports", label: "Trường chuyển đến" },
      ]
    : isBgh
      ? [
          { id: "incidents", label: "Hồ sơ" },
          { id: "alerts", label: "Cảnh báo từ ATTP" },
        ]
      : null

  const renderSkeleton = () => (
    <div
      className={styles.skeletonStack}
      role="status"
      aria-live="polite"
      aria-label="Đang tải dữ liệu"
    >
      {SKELETON_ROWS.map(key => (
        <div key={key} className={styles.skeletonRow}>
          <div className={styles.skeletonBar} />
          <div className={styles.skeletonBar} />
          <div className={styles.skeletonBar} />
          <div className={styles.skeletonBar} />
          <div className={styles.skeletonBar} />
          <div className={styles.skeletonBar} />
        </div>
      ))}
    </div>
  )

  const renderIncidentsTab = () => (
    <div className={styles.surface} aria-busy={incidentsLoading}>
      {incidentsError ? (
        <div className={styles.stateBox} role="alert">
          <div className={`${styles.stateIcon} ${styles.stateIconError}`}>
            <ErrorOutlineOutlined />
          </div>
          <p className={styles.stateTitle}>Không thể tải danh sách báo cáo ngộ độc</p>
          <p className={styles.stateDesc}>{incidentsError.message}</p>
          <Button
            type="button"
            variant="outlined"
            color="primary"
            startIcon={<ReplayOutlined />}
            onClick={onRetryIncidents}
          >
            Thử lại
          </Button>
        </div>
      ) : incidentsLoading && incidents.length === 0 ? (
        renderSkeleton()
      ) : incidents.length === 0 ? (
        <div className={styles.stateBox}>
          <div className={styles.stateIcon}>
            <ReportProblemOutlined />
          </div>
          <p className={styles.stateTitle}>
            {statusFilter
              ? "Không có báo cáo ngộ độc ở trạng thái đã chọn"
              : "Chưa có báo cáo ngộ độc nào"}
          </p>
          <p className={styles.stateDesc}>
            {statusFilter
              ? "Thử xem tất cả trạng thái."
              : isAuthority
                ? "Hồ sơ trường chuyển lên sẽ hiện ở đây."
                : "Khi cần ghi nhận dấu hiệu mất an toàn thực phẩm, hãy tạo báo cáo mới để nhà trường và cơ quan ATTP xử lý kịp thời."}
          </p>
          {statusFilter ? (
            <Button
              type="button"
              variant="outlined"
              color="primary"
              onClick={() => onStatusFilterChange("")}
            >
              Xem tất cả trạng thái
            </Button>
          ) : canReport || isBgh ? (
            <Button
              type="button"
              variant="contained"
              color="primary"
              startIcon={<AddOutlined />}
              onClick={onOpenReportDialog}
            >
              {isBgh ? "Tạo báo cáo ngộ độc gửi ATTP" : "Gửi báo cáo ngộ độc"}
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table} aria-label="Danh sách báo cáo ngộ độc">
              <thead>
                <tr>
                  <th scope="col">Mã hồ sơ</th>
                  <th scope="col">Tiêu đề</th>
                  <th scope="col" className={styles.compactHead}>Nguồn báo cáo</th>
                  <th scope="col" className={styles.compactHead}>Số học sinh có triệu chứng</th>
                  <th scope="col" className={styles.compactHead}>Thời điểm phát sinh</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Ngày tạo</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map(item => {
                  const detailUrl = `${basePath}/${item.id}`
                  const statusMeta = getIncidentStatusMeta(item.status)
                  const codeText = formatCode(item.code)
                  const sourceText =
                    INCIDENT_SOURCE_LABELS[item.source] || item.source || "—"

                  return (
                    <tr
                      key={item.id}
                      className={styles.clickableRow}
                      onClick={e => handleRowClick(e, detailUrl)}
                    >
                      <td>
                        {item.code ? (
                          <span className={styles.codeChip}>{codeText}</span>
                        ) : (
                          <span className={styles.mutedText}>—</span>
                        )}
                      </td>
                      <td className={styles.titleCell}>
                        <Link to={detailUrl} className={styles.primaryLink}>
                          {item.title || "Báo cáo ngộ độc"}
                        </Link>
                      </td>
                      <td>{sourceText}</td>
                      <td className={styles.tabularNum}>
                        {item.reportedSymptomaticCount ?? "—"}
                      </td>
                      <td className={`${styles.tabularNum} ${styles.dateCell}`}>
                        {formatDateTimeVi(item.occurredAt)}
                      </td>
                      <td>
                        <IncidentStatusBadge
                          label={statusMeta.shortLabel}
                          tone={statusMeta.tone}
                        />
                      </td>
                      <td
                        className={styles.tabularNum}
                        title={formatDateTimeVi(item.createdAt)}
                      >
                        {formatDateVi(item.createdAt)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className={styles.mobileList}>
            {incidents.map(item => {
              const detailUrl = `${basePath}/${item.id}`
              const statusMeta = getIncidentStatusMeta(item.status)
              const codeText = formatCode(item.code)
              const sourceText =
                INCIDENT_SOURCE_LABELS[item.source] || item.source || "—"

              return (
                <Link key={item.id} to={detailUrl} className={styles.mobileCard}>
                  <div className={styles.mobileCardTop}>
                    {item.code ? (
                      <span className={styles.codeChip}>{codeText}</span>
                    ) : (
                      <span className={styles.mutedText}>—</span>
                    )}
                    <IncidentStatusBadge
                      label={statusMeta.shortLabel}
                      tone={statusMeta.tone}
                    />
                  </div>
                  <div className={styles.mobileTitle}>
                    {item.title || "Báo cáo ngộ độc"}
                  </div>
                  <div className={styles.mobileMetaList}>
                    <div className={styles.mobileMetaRow}>
                      <span>Số học sinh có triệu chứng</span>
                      <span>{item.reportedSymptomaticCount ?? "—"}</span>
                    </div>
                    <div className={styles.mobileMetaRow}>
                      <span>Nguồn báo cáo</span>
                      <span>{sourceText}</span>
                    </div>
                    <div className={styles.mobileMetaRow}>
                      <span>Thời điểm phát sinh</span>
                      <span>{formatDateTimeVi(item.occurredAt)}</span>
                    </div>
                    <div className={styles.mobileMetaRow}>
                      <span>Ngày tạo</span>
                      <span>{formatDateTimeVi(item.createdAt)}</span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>

          <ListPager
            pagination={incidentsPagination}
            loading={incidentsLoading}
            onPageChange={onIncidentsPageChange}
          />
        </>
      )}
    </div>
  )

  const renderReportsTab = () => (
    <>
      {reportsError ? (
        <div className={styles.stateBox} role="alert">
          <div className={`${styles.stateIcon} ${styles.stateIconError}`}>
            <ErrorOutlineOutlined />
          </div>
          <p className={styles.stateTitle}>Không tải được hồ sơ chuyển đến</p>
          <p className={styles.stateDesc}>{reportsError.message}</p>
          <Button
            type="button"
            variant="outlined"
            color="primary"
            startIcon={<ReplayOutlined />}
            onClick={onRetryReports}
          >
            Thử lại
          </Button>
        </div>
      ) : reportsLoading && reports.length === 0 ? (
        renderSkeleton()
      ) : reports.length === 0 ? (
        <div className={styles.stateBox}>
          <div className={styles.stateIcon}>
            <InboxOutlined />
          </div>
          <p className={styles.stateTitle}>Chưa có hồ sơ chuyển đến</p>
        </div>
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table} aria-label="Hồ sơ trường chuyển đến">
              <thead>
                <tr>
                  <th scope="col">Số tham chiếu</th>
                  <th scope="col">Trạng thái gửi</th>
                  <th scope="col">Ngày chuyển</th>
                  <th scope="col" className={styles.actionCell}>
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {reports.map(report => {
                  const statusMeta = getForwardingStatusMeta(report.status)
                  const detailUrl = report.incidentId
                    ? `${basePath}/${report.incidentId}`
                    : null
                  const canReceive =
                    !report.receivedAt && !receivedReportIds.includes(report.id)
                  const isReceiving = receivingReportId === report.id

                  return (
                    <tr key={report.id}>
                      <td>
                        <span className={styles.codeChip}>
                          {formatCode(report.referenceNumber)}
                        </span>
                      </td>
                      <td>
                        <IncidentStatusBadge
                          label={statusMeta.label}
                          tone={statusMeta.tone}
                        />
                      </td>
                      <td className={styles.tabularNum}>
                        {formatDateTimeVi(report.forwardedAt || report.createdAt)}
                      </td>
                      <td className={styles.actionCell}>
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          {canReceive ? (
                            <Button
                              type="button"
                              variant="contained"
                              color="primary"
                              size="small"
                              disabled={isReceiving}
                              startIcon={<CheckCircleOutlineOutlined />}
                              onClick={() => onReceiveReport(report)}
                            >
                              {isReceiving ? "Đang tiếp nhận..." : "Tiếp nhận"}
                            </Button>
                          ) : null}
                          {detailUrl ? (
                            <Link to={detailUrl} className={styles.detailLink}>
                              <span>Chi tiết</span>
                              <ChevronRight fontSize="small" aria-hidden="true" />
                            </Link>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className={styles.mobileList}>
            {reports.map(report => {
              const statusMeta = getForwardingStatusMeta(report.status)
              const detailUrl = report.incidentId
                ? `${basePath}/${report.incidentId}`
                : null
              const canReceive =
                !report.receivedAt && !receivedReportIds.includes(report.id)
              const isReceiving = receivingReportId === report.id

              return (
                <div key={report.id} className={styles.mobileCard}>
                  <div className={styles.mobileCardTop}>
                    <span className={styles.codeChip}>
                      {formatCode(report.referenceNumber)}
                    </span>
                    <IncidentStatusBadge
                      label={statusMeta.label}
                      tone={statusMeta.tone}
                    />
                  </div>
                  <div className={styles.mobileMetaList}>
                    <div className={styles.mobileMetaRow}>
                      <span>Ngày chuyển</span>
                      <span>
                        {formatDateTimeVi(report.forwardedAt || report.createdAt)}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                    {canReceive ? (
                      <Button
                        type="button"
                        variant="contained"
                        color="primary"
                        size="small"
                        fullWidth
                        disabled={isReceiving}
                        onClick={() => onReceiveReport(report)}
                      >
                        {isReceiving ? "Đang tiếp nhận..." : "Tiếp nhận"}
                      </Button>
                    ) : null}
                    {detailUrl ? (
                      <Button
                        component={Link}
                        to={detailUrl}
                        variant="outlined"
                        color="primary"
                        size="small"
                        fullWidth
                      >
                        Xem hồ sơ
                      </Button>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>

          <ListPager
            pagination={reportsPagination}
            loading={reportsLoading}
            onPageChange={onReportsPageChange}
          />
        </>
      )}
    </>
  )

  return (
    <div className={styles.page}>
      <PageTitleBar
        icon={<ShieldAlert size={20} />}
        title={pageTitle}
        actions={
          <>
            {isBgh ? (
              <Button
                type="button"
                variant="contained"
                disableElevation
                startIcon={<PlusCircle size={16} />}
                onClick={onOpenReportDialog}
              >
                Tạo báo cáo ngộ độc gửi ATTP
              </Button>
            ) : canReport ? (
              <Button
                type="button"
                variant="contained"
                disableElevation
                startIcon={<PlusCircle size={16} />}
                onClick={onOpenReportDialog}
              >
                Gửi báo cáo ngộ độc
              </Button>
            ) : null}
          </>
        }
      />

      <section className={styles.listSection}>
        <div className={`${styles.listHead} ${tabs ? styles.listHeadTabs : ""}`}>
          {tabs ? (
            <ListTabs
              ariaLabel="Phân mục báo cáo ngộ độc"
              value={activeTab}
              onChange={onTabChange}
              items={tabs}
            />
          ) : null}
          {activeTab === "incidents" ? (
            <InlineSelect
              name="Trạng thái"
              value={statusFilter || ""}
              options={buildStatusOptions(isAuthority)}
              onChange={onStatusFilterChange}
              minWidth={240}
            />
          ) : null}
        </div>

        {isAuthority && activeTab === "reports" ? (
          <div className={styles.surface}>{renderReportsTab()}</div>
        ) : isBgh && activeTab === "alerts" ? (
          <SchoolAlertsPanel />
        ) : (
          renderIncidentsTab()
        )}
      </section>
    </div>
  )
}

IncidentListView.propTypes = {
  basePath: PropTypes.string.isRequired,
  isAuthority: PropTypes.bool,
  isBgh: PropTypes.bool,
  canReport: PropTypes.bool,
  activeTab: PropTypes.oneOf(["incidents", "reports", "alerts"]).isRequired,
  onTabChange: PropTypes.func.isRequired,
  incidents: PropTypes.array.isRequired,
  incidentsPagination: PropTypes.shape({
    page: PropTypes.number,
    limit: PropTypes.number,
    hasNext: PropTypes.bool,
  }).isRequired,
  incidentsLoading: PropTypes.bool,
  incidentsError: PropTypes.object,
  statusFilter: PropTypes.string,
  onStatusFilterChange: PropTypes.func.isRequired,
  onIncidentsPageChange: PropTypes.func.isRequired,
  onRetryIncidents: PropTypes.func.isRequired,
  reports: PropTypes.array.isRequired,
  reportsPagination: PropTypes.shape({
    page: PropTypes.number,
    limit: PropTypes.number,
    hasNext: PropTypes.bool,
  }).isRequired,
  reportsLoading: PropTypes.bool,
  reportsError: PropTypes.object,
  receivingReportId: PropTypes.string,
  receivedReportIds: PropTypes.arrayOf(PropTypes.string),
  onReceiveReport: PropTypes.func.isRequired,
  onReportsPageChange: PropTypes.func.isRequired,
  onRetryReports: PropTypes.func.isRequired,
  onOpenReportDialog: PropTypes.func.isRequired,
}

export default IncidentListView
