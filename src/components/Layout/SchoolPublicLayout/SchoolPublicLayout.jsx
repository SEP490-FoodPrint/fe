import React, { useContext, useEffect, useState } from "react";
import { Link, Outlet, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { CircularProgress, Typography } from "@mui/material";

import ROUTER from "src/router/ROUTER";
import SchoolService from "src/services/SchoolService";
import { StoreContext } from "src/contexts";
import NotFound from "src/pages/SUPPORTPAGES/NotFound";

import SchoolHeader from "./component/SchoolHeader";
import SchoolFooter from "./component/SchoolFooter";
import styles from "./SchoolPublicLayout.module.scss";

function SchoolPublicLayout() {
  const { schoolCode } = useParams();
  const [school, setSchool] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const { loginStore } = useContext(StoreContext) || {};
  const isLoggedIn = Boolean(loginStore?.isLoginContext);

  useEffect(() => {
    let isMounted = true;
    const fetchSchool = async () => {
      if (!schoolCode) {
        setLoading(false);
        setError("Liên kết thiếu thông tin trường.");
        return;
      }

      setLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const res = await SchoolService.getSchoolDetailByCode(schoolCode);
        const data = res?.data && !res.data.data ? res.data : res?.data?.data || res;
        if (isMounted) {
          if (data && (data.id || data.code || data.name)) {
            setSchool(data);
          } else {
            setNotFound(true);
            setError("Không tìm thấy trường này.");
          }
        }
      } catch (err) {
        if (isMounted) {
          console.error("Lỗi khi tải thông tin trường học tại SchoolPublicLayout:", err);
          const status = err?.response?.status;
          setNotFound(status === 404 || status === 400);
          setError(
            status === 404 || status === 400
              ? "Không tìm thấy trường này. Kiểm tra lại đường dẫn hoặc mã trường."
              : "Chưa tải được thông tin trường. Vui lòng thử lại.",
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchSchool();
    return () => {
      isMounted = false;
    };
  }, [schoolCode]);

  // BUG-04: /school/:schoolCode bắt mọi đường dẫn /school/<chữ> không phải màn nội bộ. Người đã đăng nhập
  // gõ nhầm (vd. /school/cooking) thấy trang 404 chung có nút về màn làm việc, không phải cổng công khai trường.
  if (!loading && notFound && isLoggedIn) return <NotFound />;

  return (
    <div className={styles.layoutWrapper}>
      {/* 1. Header trường học dùng chung */}
      <SchoolHeader school={school} />

      {/* 2. Nội dung trang con hoặc trạng thái tải / lỗi */}
      <main className={styles.mainContent}>
        {loading ? (
          <div className={styles.loadingWrapper}>
            <CircularProgress size={36} sx={{ color: "var(--color-primary)" }} />
            <span>Đang tải thông tin trường học...</span>
          </div>
        ) : error || !school ? (
          <div className={styles.errorCard}>
            <AlertCircle size={40} className={styles.errorIcon} />
            <Typography variant="h2" className={styles.errorTitle}>
              Không thể hiển thị thông tin trường
            </Typography>
            <p className={styles.errorDesc}>
              {error || "Trường học không tồn tại hoặc đã ngừng hoạt động trên hệ thống."}
            </p>
            <Link to={ROUTER.SCHOOL_LIST} className={styles.backListBtn}>
              <ArrowLeft size={16} />
              <span>Xem danh sách trường học</span>
            </Link>
          </div>
        ) : (
          <Outlet context={{ school, schoolCode }} />
        )}
      </main>

      {/* 3. Footer trường học dùng chung */}
      <SchoolFooter school={school} />
    </div>
  );
}

export default SchoolPublicLayout;
