import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { Link } from "react-router-dom"
import {
  Check,
  ChevronRight,
  QrCode,
} from "lucide-react"
import defaultHeroImage from "src/assets/images/school-meal-service.png"
import { NO_DATA_TEXT } from "src/constants/ui"
import styles from "./SchoolHero.module.scss"

function SchoolHero({ school, schoolCode, gradeCount = 0 }) {
  const activeCode = school?.code || schoolCode || ""
  const schoolName = school?.name || NO_DATA_TEXT
  const traceHref = activeCode ? `/school/${activeCode}/daily-menu` : "#thuc-don-tuan"
  const [coverFailed, setCoverFailed] = useState(false)

  useEffect(() => {
    setCoverFailed(false)
  }, [school?.coverImageUrl])

  const heroSrc =
    school?.coverImageUrl && !coverFailed ? school.coverImageUrl : defaultHeroImage

  return (
    <>
      {/* 1. Khối giới thiệu: nội dung một bên, ảnh bìa một bên */}
      <section id="gioi-thieu" className={styles.heroBannerSection}>
        <div className={styles.container}>
          <div className={styles.heroCard}>
            <div className={styles.heroGrid}>
              {/* Bên trái: Nội dung trường */}
              <div className={styles.leftCol}>
                <span className={styles.welcomePill}>
                  <span className={styles.welcomeDot} aria-hidden="true" />
                  <span>Chào mừng Quý phụ huynh và các em học sinh!</span>
                </span>

                <h1 className={styles.schoolTitle}>{schoolName}</h1>

                {school?.description && (
                  <p className={styles.description}>{school.description}</p>
                )}

                <div className={styles.ctaGroup}>
                  <Link to={traceHref} className={styles.traceCta}>
                    <span className={styles.tracePulseDot} aria-hidden="true" />
                    <QrCode size={17} />
                    <span>Truy xuất nguồn gốc suất ăn</span>
                    <ChevronRight size={16} className={styles.ctaArrow} />
                  </Link>
                </div>
              </div>

              {/* Bên phải: Ảnh bìa trường */}
              <div className={styles.rightCol}>
                <div className={styles.imageFrame}>
                  <img
                    src={heroSrc}
                    alt={`Ảnh bìa ${schoolName}`}
                    className={styles.heroImg}
                    loading="eager"
                    onError={() => {
                      if (!coverFailed) setCoverFailed(true)
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Dải thông tin chương trình minh bạch bữa ăn giống mẫu ảnh */}
      <section className={styles.programSection} aria-label="Chương trình minh bạch bữa ăn học đường">
        <div className={styles.container}>
          <div className={styles.programCard}>
            <div className={styles.programLeft}>
              <h2 className={styles.programTitle}>
                <span className={styles.programKickerLine}>Chương trình</span>
                <span className={styles.programMainLine}>Minh bạch bữa ăn học đường</span>
              </h2>
              <svg
                className={styles.programSwoosh}
                viewBox="0 0 180 14"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 10.5C48 3.2 118 2.4 177 6.8"
                  stroke="#189a52"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <div className={styles.programRight}>
              <ul className={styles.programChecks}>
                <li>
                  <span className={styles.solidCheckBadge} aria-hidden="true">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  <span>Truy xuất rõ ràng nguồn gốc nguyên liệu và nhật ký chế biến mỗi ngày.</span>
                </li>
                <li>
                  <span className={styles.solidCheckBadge} aria-hidden="true">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  <span>
                    Công khai thực đơn theo tuần{gradeCount > 0 ? ` cho ${gradeCount} khối học` : ""}.
                  </span>
                </li>
                <li>
                  <span className={styles.solidCheckBadge} aria-hidden="true">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  <span>Đảm bảo dinh dưỡng và an toàn vệ sinh thực phẩm.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

SchoolHero.propTypes = {
  school: PropTypes.shape({
    name: PropTypes.string,
    code: PropTypes.string,
    description: PropTypes.string,
    coverImageUrl: PropTypes.string,
  }),
  schoolCode: PropTypes.string,
  gradeCount: PropTypes.number,
}

export default SchoolHero
