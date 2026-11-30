import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";
import { Mail, MapPin, Phone, Sun } from "lucide-react";
import { NO_DATA_TEXT } from "src/constants/ui";
import ROUTER from "src/router/ROUTER";
import styles from "./SchoolFooter.module.scss";

function SchoolFooter({ school }) {
  const location = useLocation();
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [school?.logoUrl]);

  const schoolCode = school?.code || "";
  const schoolAddress = school?.address || NO_DATA_TEXT;
  const schoolPhone = school?.phone || school?.hotline || NO_DATA_TEXT;
  const schoolEmail = school?.email || NO_DATA_TEXT;
  const landingHref = schoolCode ? `/school/${schoolCode}` : ROUTER.DEFAULT;
  const dailyMenuHref = schoolCode ? `/school/${schoolCode}/daily-menu` : ROUTER.DEFAULT;
  const isLanding = Boolean(schoolCode) && location.pathname.toUpperCase() === `/SCHOOL/${schoolCode.toUpperCase()}`;

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.topRow}>
          {/* Thông tin trường kèm logo & địa chỉ */}
          <div className={styles.schoolBrandBlock}>
            <Link to={landingHref} className={styles.brandRow}>
              <div className={`${styles.logoBadge} ${school?.logoUrl && !logoFailed ? styles.logoBadgeImg : ""}`}>
                {school?.logoUrl && !logoFailed ? (
                  <img
                    src={school.logoUrl}
                    alt={school?.name || "Logo trường"}
                    className={styles.schoolLogo}
                    onError={() => setLogoFailed(true)}
                  />
                ) : (
                  <Sun size={18} strokeWidth={2.2} />
                )}
              </div>
              <div className={styles.brandText}>
                <span className={styles.brandName}>
                  {school?.name || NO_DATA_TEXT}
                </span>
                <span className={styles.brandSub}>
                  Cổng thông tin bán trú minh bạch FoodPrint
                </span>
              </div>
            </Link>

            <div className={styles.metaStack}>
              <span className={styles.metaItem}>
                <MapPin size={14} className={styles.icon} />
                <span>{schoolAddress}</span>
              </span>
              <div className={styles.contactPairRow}>
                <span className={styles.metaItem}>
                  <Phone size={14} className={styles.icon} />
                  <span>{schoolPhone}</span>
                </span>
                <span className={styles.metaItem}>
                  <Mail size={14} className={styles.icon} />
                  <span>{schoolEmail}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Điều hướng gọn */}
          <nav className={styles.navLinks} aria-label="Liên kết nhanh của trường">
            {isLanding ? (
              <a href="#thuc-don-tuan" className={styles.link}>
                Thực đơn tuần
              </a>
            ) : (
              <Link to={landingHref} className={styles.link}>
                Trang trường
              </Link>
            )}
            <Link to={dailyMenuHref} className={styles.link}>
              Thực đơn hôm nay
            </Link>
            <Link to={ROUTER.DEFAULT} className={styles.link}>
              Trang chủ FoodPrint
            </Link>
          </nav>
        </div>

        <div className={styles.bottomBar}>
          <p className={styles.copyrightText}>
            © 2026 {school?.name || NO_DATA_TEXT} · Hệ thống truy xuất bữa ăn học đường FoodPrint
          </p>
        </div>
      </div>
    </footer>
  );
}

SchoolFooter.propTypes = {
  school: PropTypes.shape({
    name: PropTypes.string,
    code: PropTypes.string,
    logoUrl: PropTypes.string,
    address: PropTypes.string,
    phone: PropTypes.string,
    hotline: PropTypes.string,
    email: PropTypes.string,
  }),
};

SchoolFooter.defaultProps = {
  school: null,
};

export default SchoolFooter;
