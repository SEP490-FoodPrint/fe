import React, { useState } from "react"
import PropTypes from "prop-types"
import { Link } from "react-router-dom"
import { ChevronRight, MapPin, ShieldCheck } from "lucide-react"
import styles from "./SchoolCard.module.scss"

// Toàn bộ thẻ card là một liên kết trực tiếp tới cổng thông tin công khai của trường.
function SchoolCard({ school }) {
  const [coverFailed, setCoverFailed] = useState(false)
  const [logoFailed, setLogoFailed] = useState(false)

  const hasCover = Boolean(school.coverImageUrl && !coverFailed)
  const hasLogo = Boolean(school.logoUrl && !logoFailed)
  const isActive = school.status === "ACTIVE"
  const initials = school.shortName || school.code?.slice(0, 2) || "TH"
  const locationText =
    school.address ||
    [school.district, school.city].filter(Boolean).join(", ") ||
    "Đang cập nhật địa chỉ"

  return (
    <Link
      to={`/school/${school.code}`}
      className={styles.card}
      aria-label={`Mở trang ${school.name}`}
    >
      {/* Ảnh bìa thu gọn ở phần đầu card */}
      <div className={`${styles.coverWrap} ${!hasCover ? styles.coverFallback : ""}`}>
        {hasCover && (
          <img
            src={school.coverImageUrl}
            alt={`Ảnh bìa ${school.name}`}
            className={styles.coverImg}
            loading="lazy"
            onError={() => setCoverFailed(true)}
          />
        )}
        <div className={styles.coverOverlay} aria-hidden="true" />

        <span className={`${styles.statusPill} ${!isActive ? styles.statusPaused : ""}`}>
          <span className={styles.statusDot} />
          <span>{isActive ? "Đang hoạt động" : "Tạm ngưng"}</span>
        </span>
      </div>

      {/* Logo trường nổi nhẹ qua mép dưới ảnh bìa */}
      <div className={styles.body}>
        <div className={styles.logoRow}>
          <div className={`${styles.avatarBox} ${hasLogo ? styles.avatarWithImg : ""}`}>
            {hasLogo ? (
              <img
                src={school.logoUrl}
                alt={`Logo ${school.name}`}
                className={styles.avatarImg}
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <span>{initials}</span>
            )}
          </div>
        </div>

        <h3 className={styles.schoolName}>{school.name}</h3>

        <div className={styles.addressRow}>
          <MapPin size={14} className={styles.pinIcon} />
          <span>{locationText}</span>
        </div>

        <div className={styles.footerRow}>
          <span className={styles.traceTag}>
            <ShieldCheck size={14} />
            <span>Thực đơn &amp; truy xuất</span>
          </span>
          <ChevronRight size={16} className={styles.arrowIcon} aria-hidden="true" />
        </div>
      </div>
    </Link>
  )
}

SchoolCard.propTypes = {
  school: PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    code: PropTypes.string,
    shortName: PropTypes.string,
    logoUrl: PropTypes.string,
    coverImageUrl: PropTypes.string,
    address: PropTypes.string,
    district: PropTypes.string,
    city: PropTypes.string,
    status: PropTypes.string,
  }).isRequired,
}

export default SchoolCard
