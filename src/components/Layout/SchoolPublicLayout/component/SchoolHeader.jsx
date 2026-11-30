import React, { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";
import { House, LogIn, Sun } from "lucide-react";
import { StoreContext } from "src/contexts";
import PublicAccountMenu from "src/components/Common/PublicAccountMenu";
import { NO_DATA_TEXT } from "src/constants/ui";
import ROUTER from "src/router/ROUTER";
import styles from "./SchoolHeader.module.scss";

function SchoolHeader({ school }) {
  const { loginStore } = useContext(StoreContext);
  const isLoginContext = loginStore?.isLoginContext;
  const location = useLocation();

  const isDailyMenuPage = location.pathname.includes("/daily-menu");
  const isTracePage = location.pathname.endsWith("/meal-traceability");
  const schoolCode = school?.code || "";

  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [school?.logoUrl]);

  const activeTab = isDailyMenuPage ? "daily" : !isTracePage ? "home" : null;
  const navBarRef = useRef(null);
  const homeLinkRef = useRef(null);
  const dailyLinkRef = useRef(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, visible: false });

  useLayoutEffect(() => {
    const updateIndicator = () => {
      if (!navBarRef.current) return;
      const activeEl =
        activeTab === "home"
          ? homeLinkRef.current
          : activeTab === "daily"
            ? dailyLinkRef.current
            : null;
      if (!activeEl) {
        setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      setIndicator({
        left: activeEl.offsetLeft,
        width: activeEl.offsetWidth,
        visible: true,
      });
    };

    updateIndicator();
    window.addEventListener("resize", updateIndicator);
    return () => window.removeEventListener("resize", updateIndicator);
  }, [activeTab, schoolCode, location.pathname]);

  const homeHref = `/school/${schoolCode}`;
  const dailyHref = `/school/${schoolCode}/daily-menu`;

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        {/* Left: Về trang chủ & Brand trường */}
        <div className={styles.leftGroup}>
          <Link to={ROUTER.DEFAULT} className={styles.backHubLink}>
           <House />
          </Link>

          <div className={styles.separator} />

          <Link to={`/school/${schoolCode}`} className={styles.schoolBrand}>
            <div className={styles.logoBadge}>
              {school?.logoUrl && !logoFailed ? (
                <img
                  src={school.logoUrl}
                  alt={school.name || "Logo trường"}
                  className={styles.schoolLogo}
                  onError={() => setLogoFailed(true)}
                />
              ) : (
                <Sun size={22} strokeWidth={2.2} />
              )}
            </div>
            <div className={styles.schoolMeta}>
              <span className={styles.schoolName}>
                {school?.name || NO_DATA_TEXT}
              </span>
              <span className={styles.schoolSubtext}>
                Hệ thống Bán trú FoodPrint
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Navigation Links */}
        <nav ref={navBarRef} className={styles.navBar} aria-label="School Navigation">
          <Link
            ref={homeLinkRef}
            to={homeHref}
            onClick={() => {
              if (!isDailyMenuPage && !isTracePage) {
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className={`${styles.navItem} ${activeTab === "home" ? styles.isActive : ""}`}
          >
            Trang chủ
          </Link>
          <Link
            ref={dailyLinkRef}
            to={dailyHref}
            className={`${styles.navItem} ${activeTab === "daily" ? styles.isActive : ""}`}
          >
            Thực đơn
          </Link>
          <Link to={ROUTER.SCHOOL_LIST} className={styles.navItem}>
            Danh sách trường
          </Link>
          <span
            aria-hidden="true"
            className={styles.activeIndicator}
            style={{
              width: `${indicator.width}px`,
              transform: `translateX(${indicator.left}px)`,
              opacity: indicator.visible ? 1 : 0,
            }}
          />
        </nav>

        {/* Right: Auth */}
        <div className={styles.rightGroup}>

          {/* User Auth Info */}
          {isLoginContext ? (
            <PublicAccountMenu />
          ) : (
            <Link to={ROUTER.LOGIN} className={styles.loginBtn}>
              <LogIn size={15} />
              <span>Đăng nhập</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

SchoolHeader.propTypes = {
  school: PropTypes.shape({
    name: PropTypes.string,
    code: PropTypes.string,
    logoUrl: PropTypes.string,
  }),
};

SchoolHeader.defaultProps = {
  school: null,
};

export default SchoolHeader;
