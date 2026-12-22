import React, { lazy, Suspense } from "react"
import { useRoutes, Navigate } from "react-router-dom"
import SpinCustom from "src/components/SpinCustom"
import MainLayout, { AuthLayout, PublicLayout, SchoolPublicLayout } from "src/components/Layout"
import AccountLayout from "src/components/Layout/AccountLayout/AccountLayout"
import { ORG_TYPES, ROLES } from "src/constants/roles"
import ROUTER from "./ROUTER"

// Lazy load Pages
const PlatformHome = lazy(() => import("src/pages/ANONYMOUS/PlatformHome"))
const SchoolListPage = lazy(() => import("src/pages/ANONYMOUS/SchoolList"))
const ProfilePage = lazy(() => import("src/pages/ANONYMOUS/Profile"))
const ChangePassword = lazy(() => import("src/pages/ANONYMOUS/ChangePassword"))
const SchoolLanding = lazy(() => import("src/pages/ANONYMOUS/SchoolLanding"))
const MealDetail = lazy(() => import("src/pages/ANONYMOUS/MealDetail"))
const LoginPage = lazy(() => import("src/pages/ANONYMOUS/Login"))
const RegisterPage = lazy(() => import("src/pages/ANONYMOUS/Register"))
const RegistrationProfile = lazy(() => import("src/pages/ANONYMOUS/RegistrationProfile"))
const RegistrationDetail = lazy(() => import("src/pages/ANONYMOUS/RegistrationDetail"))
const AccountActivation = lazy(() => import("src/pages/ANONYMOUS/AccountActivation"))
const EmailSetup = lazy(() => import("src/pages/ANONYMOUS/EmailSetup"))
const ForgotPassword = lazy(() => import("src/pages/ANONYMOUS/ForgotPassword"))
const Forbidden = lazy(() => import("src/pages/SUPPORTPAGES/Forbidden"))
const NotFound = lazy(() => import("src/pages/SUPPORTPAGES/NotFound"))
const RoleRoute = lazy(() => import("src/pages/SUPPORTPAGES/RoleRoute"))

// SYSTEM pages
const DirectoryList = lazy(() => import("src/pages/SYSTEM/OrganizationDirectory").then(module => ({ default: module.DirectoryList })))
const DirectoryDetail = lazy(() => import("src/pages/SYSTEM/OrganizationDirectory").then(module => ({ default: module.DirectoryDetail })))
const OrgApproval = lazy(() => import("src/pages/SYSTEM/OrgApproval"))
const OrgApprovalDetail = lazy(() => import("src/pages/SYSTEM/OrgApprovalDetail"))
const MeasurementUnits = lazy(() => import("src/pages/SYSTEM/MeasurementUnits"))
const SystemConfig = lazy(() => import("src/pages/SYSTEM/SystemConfig"))
const ProcessReminders = lazy(() => import("src/pages/SYSTEM/ProcessReminders"))
const AuthorityOfficers = lazy(() => import("src/pages/SYSTEM/AuthorityOfficers"))

// AUTHORITY pages
const AuthoritySchools = lazy(() => import("src/pages/AUTHORITY/AuthoritySchools"))
const AuthoritySchoolDetail = lazy(() => import("src/pages/AUTHORITY/AuthoritySchoolDetail"))

// COMMON multi-portal pages
const AuthorityComplaints = lazy(() => import("src/pages/COMMON/AuthorityComplaints"))
const FoodSafetyIncidents = lazy(() => import("src/pages/COMMON/FoodSafetyIncidents"))
const SupplierEnforcement = lazy(() => import("src/pages/COMMON/SupplierEnforcement"))
const ContractTerminations = lazy(() => import("src/pages/COMMON/ContractTerminations"))
const ContractSourceRequests = lazy(() => import("src/pages/COMMON/ContractSourceRequests"))

// SUPPLIER pages
const IngredientCatalog = lazy(() => import("src/pages/SUPPLIER/IngredientCatalog"))
const SourceFacilities = lazy(() => import("src/pages/SUPPLIER/SourceFacilities"))
const SupplyOrders = lazy(() => import("src/pages/SUPPLIER/SupplyOrders"))
const SupplyForecast = lazy(() => import("src/pages/SUPPLIER/SupplyForecast"))
const SupplierDeliveries = lazy(() => import("src/pages/SUPPLIER/SupplierDeliveries"))
const SupplierStaff = lazy(() => import("src/pages/SUPPLIER/SupplierStaff"))
const SupplierSchools = lazy(() => import("src/pages/SUPPLIER/SupplierSchools"))
const SupplierComplaints = lazy(() => import("src/pages/SUPPLIER/SupplierComplaints"))
const SupplierEnforcementDecisions = lazy(() => import("src/pages/SUPPLIER/SupplierEnforcementDecisions"))

// SCHOOL pages
const SchoolOverview = lazy(() => import("src/pages/SCHOOL/SchoolOverview"))
const HomeroomOverview = lazy(() => import("src/pages/SCHOOL/HomeroomOverview"))
const HomeroomAllergies = lazy(() => import("src/pages/SCHOOL/HomeroomAllergies"))
const SchoolAdministration = lazy(() => import("src/pages/SCHOOL/Administration"))
const SchoolAccountCreate = lazy(() => import("src/pages/SCHOOL/Administration/CreateAccount"))
const SchoolAccountEdit = lazy(() => import("src/pages/SCHOOL/Administration/EditAccount"))
const MenuApproval = lazy(() => import("src/pages/SCHOOL/MenuApproval"))
const MenuPlanning = lazy(() => import("src/pages/SCHOOL/MenuPlanning"))
const CreateMenu = lazy(() => import("src/pages/SCHOOL/MenuPlanning/CreateMenu"))
const MenuDetail = lazy(() => import("src/pages/SCHOOL/MenuPlanning/MenuDetail"))
const EditMenu = lazy(() => import("src/pages/SCHOOL/MenuPlanning/EditMenu"))
const HealthOverview = lazy(() => import("src/pages/SCHOOL/HealthOverview"))
const HealthAllergy = lazy(() => import("src/pages/SCHOOL/HealthAllergy"))
const DishCatalog = lazy(() => import("src/pages/SCHOOL/DishCatalog"))
const KitchenCooking = lazy(() => import("src/pages/SCHOOL/KitchenCooking"))
const KitchenMealAllocation = lazy(() => import("src/pages/SCHOOL/KitchenMealAllocation"))
const KitchenMenu = lazy(() => import("src/pages/SCHOOL/KitchenCooking/KitchenMenu"))
const KitchenBatches = lazy(() => import("src/pages/SCHOOL/KitchenCooking/CookingBatches"))
const KitchenCreateBatch = lazy(() => import("src/pages/SCHOOL/KitchenCooking/CreateBatch"))
const KitchenCreateBatchSeparate = lazy(() => import("src/pages/SCHOOL/KitchenCooking/CreateBatchSeparate"))
const KitchenBatchDetail = lazy(() => import("src/pages/SCHOOL/KitchenCooking/BatchDetail"))
const KitchenSamples = lazy(() => import("src/pages/SCHOOL/KitchenCooking/KitchenSamples"))
const SampleStorage = lazy(() => import("src/pages/SCHOOL/KitchenCooking/SampleStorage"))
const Traceability = lazy(() => import("src/pages/SCHOOL/Traceability"))
const ReverseTrace = lazy(() => import("src/pages/SCHOOL/ReverseTrace"))
const RecordCorrections = lazy(() => import("src/pages/SCHOOL/RecordCorrections"))
const AuditLogs = lazy(() => import("src/pages/SCHOOL/AuditLogs"))
const BlockchainPolicy = lazy(() => import("src/pages/SCHOOL/BlockchainPolicy"))
const DailyMealConfirm = lazy(() => import("src/pages/SCHOOL/DailyMealConfirm"))
const IngredientInspect = lazy(() => import("src/pages/SCHOOL/IngredientInspect"))
const WarehouseManage = lazy(() => import("src/pages/SCHOOL/WarehouseManage"))
const SchoolIngredientCatalog = lazy(() => import("src/pages/SCHOOL/IngredientCatalog"))
const IngredientOrders = lazy(() => import("src/pages/SCHOOL/IngredientOrders"))

const IngredientReports = lazy(() => import("src/pages/SCHOOL/IngredientReports"))
const MealFeedback = lazy(() => import("src/pages/SCHOOL/MealFeedback"))
const MealComplaints = lazy(() => import("src/pages/SCHOOL/MealComplaints"))
const IngredientFeedback = lazy(() => import("src/pages/SCHOOL/IngredientFeedback"))
const SupplierRelationships = lazy(() => import("src/pages/SCHOOL/SupplierRelationships"))
const ClassAssignment = lazy(() => import("src/pages/SCHOOL/ClassAssignment"))
const SchoolGrades = lazy(() => import("src/pages/SCHOOL/SchoolGrades"))
const CookingMode = lazy(() => import("src/pages/SCHOOL/CookingMode"))
const Batch1OrderMode = lazy(() => import("src/pages/SCHOOL/Batch1OrderMode"))
const KitchenWasteRates = lazy(() => import("src/pages/SCHOOL/KitchenWasteRates"))
const SamplePolicy = lazy(() => import("src/pages/SCHOOL/SamplePolicy"))
const SchoolMeals = lazy(() => import("src/pages/SCHOOL/SchoolMeals"))
const MealServingTimes = lazy(() => import("src/pages/SCHOOL/MealServingTimes"))
const AcademicYearConfiguration = lazy(() => import("src/pages/SCHOOL/AcademicYearConfiguration"))
const MealTraceability = lazy(() => import("src/pages/SCHOOL/MealTraceability"))
const DeliveryInspectionRoles = lazy(() => import("src/pages/SCHOOL/DeliveryInspectionRoles"))

function LazyWrapper({ children }) {
  return (
    <Suspense fallback={null}>
      {children}
    </Suspense>
  )
}

const routes = [
  // 1. Trang chủ Nền tảng FoodPrint (Công khai)
  {
    element: <PublicLayout />,
    children: [
      {
        path: ROUTER.DEFAULT,
        element: (
          <LazyWrapper>
            <PlatformHome />
          </LazyWrapper>
        ),
      },
      {
        path: ROUTER.SCHOOL_LIST,
        element: (
          <LazyWrapper>
            <SchoolListPage />
          </LazyWrapper>
        ),
      },
      {
        path: ROUTER.SCHOOL_MEAL_TRACEABILITY,
        element: (
          <LazyWrapper>
            <MealTraceability />
          </LazyWrapper>
        ),
      },
    ],
  },

  {
    element: <AccountLayout />,
    children: [
      { path: ROUTER.PROFILE, element: <LazyWrapper><ProfilePage /></LazyWrapper> },
      { path: ROUTER.CHANGE_PASSWORD, element: <LazyWrapper><ChangePassword /></LazyWrapper> },
      { path: ROUTER.REGISTRATION_PROFILE, element: <LazyWrapper><RegistrationProfile /></LazyWrapper> },
      // Trang trạng thái cũ đã gộp vào trang chi tiết; giữ đường dẫn cũ để link/bookmark cũ vẫn tới đúng chỗ.
      { path: "/register/status", element: <Navigate to={ROUTER.REGISTRATION_DETAIL} replace /> },
      { path: ROUTER.REGISTRATION_DETAIL, element: <LazyWrapper><RegistrationDetail /></LazyWrapper> },
    ],
  },

  // 2. Phân hệ Cổng thông tin Trường học (Công khai dùng chung SchoolPublicLayout)
  {
    element: <SchoolPublicLayout />,
    children: [
      {
        path: ROUTER.SCHOOL_LANDING,
        element: (
          <LazyWrapper>
            <SchoolLanding />
          </LazyWrapper>
        ),
      },
      {
        path: ROUTER.SCHOOL_MEAL_DETAIL,
        element: (
          <LazyWrapper>
            <MealDetail />
          </LazyWrapper>
        ),
      },
      {
        path: ROUTER.SCHOOL_PUBLIC_MEAL_TRACEABILITY,
        element: (
          <LazyWrapper>
            <MealTraceability />
          </LazyWrapper>
        ),
      },
    ],
  },

  // 3. Trang Đăng nhập (Công khai với AuthLayout)
  {
    element: <AuthLayout />,
    children: [
      {
        path: ROUTER.LOGIN,
        element: (
          <LazyWrapper>
            <LoginPage />
          </LazyWrapper>
        ),
      },
      { path: ROUTER.REGISTER, element: <LazyWrapper><RegisterPage /></LazyWrapper> },
      { path: ROUTER.ACTIVATE_ACCOUNT, element: <LazyWrapper><AccountActivation /></LazyWrapper> },
      { path: ROUTER.EMAIL_SETUP, element: <LazyWrapper><EmailSetup /></LazyWrapper> },
      { path: ROUTER.FORGOT_PASSWORD, element: <LazyWrapper><ForgotPassword /></LazyWrapper> },
      { path: ROUTER.PASSWORD_RECOVERY_CODE, element: <LazyWrapper><ForgotPassword /></LazyWrapper> },
      { path: ROUTER.RESET_PASSWORD, element: <LazyWrapper><ForgotPassword /></LazyWrapper> },
    ],
  },

  // 4. Phân hệ SYSTEM (Bảo vệ: Chỉ SYSTEM_ADMIN)
  {
    element: (
      <LazyWrapper>
        <RoleRoute allowedOrg={ORG_TYPES.SYSTEM} allowedRoles={[ROLES.SYSTEM_ADMIN]} />
      </LazyWrapper>
    ),
    children: [
      {
        element: <MainLayout type="SYSTEM" />,
        children: [
          // Gốc phân hệ: chuyển về màn đầu tiên (người ngoài phân hệ thấy 403 thay vì 404)
          { path: ROUTER.SYSTEM, element: <Navigate to={ROUTER.SYSTEM_ORG_APPROVAL} replace /> },
          { path: ROUTER.SYSTEM_ORG_APPROVAL, element: <LazyWrapper><OrgApproval /></LazyWrapper> },
          { path: ROUTER.SYSTEM_ORG_APPROVAL_DETAIL, element: <LazyWrapper><OrgApprovalDetail /></LazyWrapper> },
          { path: ROUTER.SYSTEM_SCHOOL_LIST, element: <LazyWrapper><DirectoryList kind="school" /></LazyWrapper> },
          { path: ROUTER.SYSTEM_SCHOOL_DETAIL, element: <LazyWrapper><DirectoryDetail kind="school" /></LazyWrapper> },
          { path: ROUTER.SYSTEM_SUPPLIER_LIST, element: <LazyWrapper><DirectoryList kind="supplier" /></LazyWrapper> },
          { path: ROUTER.SYSTEM_SUPPLIER_DETAIL, element: <LazyWrapper><DirectoryDetail kind="supplier" /></LazyWrapper> },
          { path: ROUTER.SYSTEM_AUTHORITY_OFFICERS, element: <LazyWrapper><AuthorityOfficers /></LazyWrapper> },
          { path: ROUTER.SYSTEM_AUTHORITY_OFFICER_DETAIL, element: <LazyWrapper><AuthorityOfficers /></LazyWrapper> },
          { path: ROUTER.SYSTEM_ENFORCEMENT_ACTIONS, element: <LazyWrapper><SupplierEnforcement /></LazyWrapper> },
          { path: ROUTER.SYSTEM_ENFORCEMENT_ACTION_DETAIL, element: <LazyWrapper><SupplierEnforcement /></LazyWrapper> },
          { path: ROUTER.SYSTEM_MEASUREMENT_UNITS, element: <LazyWrapper><MeasurementUnits /></LazyWrapper> },
          { path: ROUTER.SYSTEM_CONFIG, element: <LazyWrapper><SystemConfig /></LazyWrapper> },
          { path: ROUTER.SYSTEM_CONFIG_DETAIL, element: <LazyWrapper><SystemConfig /></LazyWrapper> },
          { path: ROUTER.SYSTEM_PROCESS_REMINDERS, element: <LazyWrapper><ProcessReminders /></LazyWrapper> },
        ],
      },
    ],
  },

  // 4b. Phân hệ AUTHORITY (Bảo vệ: Cán bộ An toàn thực phẩm cấp xã — không có Dashboard)
  {
    element: (
      <LazyWrapper>
        <RoleRoute allowedOrg={ORG_TYPES.AUTHORITY} allowedRoles={[ROLES.COMMUNE_FOOD_SAFETY_OFFICER]} />
      </LazyWrapper>
    ),
    children: [
      {
        element: <MainLayout type="AUTHORITY" />,
        children: [
          { path: ROUTER.AUTHORITY, element: <Navigate to={ROUTER.AUTHORITY_SCHOOLS} replace /> },
          { path: ROUTER.AUTHORITY_SCHOOLS, element: <LazyWrapper><AuthoritySchools /></LazyWrapper> },
          { path: ROUTER.AUTHORITY_SCHOOL_DETAIL, element: <LazyWrapper><AuthoritySchoolDetail /></LazyWrapper> },
          { path: ROUTER.AUTHORITY_INCIDENTS, element: <LazyWrapper><FoodSafetyIncidents /></LazyWrapper> },
          { path: ROUTER.AUTHORITY_INCIDENT_DETAIL, element: <LazyWrapper><FoodSafetyIncidents /></LazyWrapper> },
          { path: ROUTER.AUTHORITY_COMPLAINTS, element: <LazyWrapper><AuthorityComplaints basePath={ROUTER.AUTHORITY_COMPLAINTS} /></LazyWrapper> },
          { path: ROUTER.AUTHORITY_COMPLAINT_DETAIL, element: <LazyWrapper><AuthorityComplaints basePath={ROUTER.AUTHORITY_COMPLAINTS} /></LazyWrapper> },
          { path: ROUTER.AUTHORITY_ENFORCEMENT_ACTIONS, element: <LazyWrapper><SupplierEnforcement /></LazyWrapper> },
          { path: ROUTER.AUTHORITY_ENFORCEMENT_ACTION_DETAIL, element: <LazyWrapper><SupplierEnforcement /></LazyWrapper> },
        ],
      },
    ],
  },

  // 5. Phân hệ SUPPLIER (Bảo vệ: Chỉ INGREDIENT_SUPPLIER)
  {
    element: (
      <LazyWrapper>
        <RoleRoute
          allowedOrg={ORG_TYPES.SUPPLIER}
          allowedRoles={[
            ROLES.INGREDIENT_SUPPLIER_ADMIN,
            ROLES.INGREDIENT_SUPPLIER_STAFF,
            ROLES.INGREDIENT_SUPPLIER,
          ]}
        />
      </LazyWrapper>
    ),
    children: [
      {
        element: <MainLayout type="SUPPLIER" />,
        children: [
          // Gốc phân hệ và màn Tổng quan NCC đã bỏ: chuyển về Đơn hàng cung ứng (mục đầu sidebar)
          { path: ROUTER.SUPPLIER, element: <Navigate to={ROUTER.SUPPLIER_ORDERS} replace /> },
          { path: ROUTER.SUPPLIER_OVERVIEW, element: <Navigate to={ROUTER.SUPPLIER_ORDERS} replace /> },
          { path: ROUTER.SUPPLIER_INGREDIENTS, element: <LazyWrapper><IngredientCatalog /></LazyWrapper> },
          { path: ROUTER.SUPPLIER_INGREDIENT_DETAIL, element: <LazyWrapper><IngredientCatalog /></LazyWrapper> },
          {
            element: <RoleRoute allowedRoles={[ROLES.INGREDIENT_SUPPLIER_ADMIN]} />,
            children: [
              { path: ROUTER.SUPPLIER_SOURCE_FACILITIES, element: <LazyWrapper><SourceFacilities /></LazyWrapper> },
              { path: ROUTER.SUPPLIER_SOURCE_FACILITY_DETAIL, element: <LazyWrapper><SourceFacilities /></LazyWrapper> },
              { path: ROUTER.SUPPLIER_STAFF, element: <LazyWrapper><SupplierStaff /></LazyWrapper> },
              { path: ROUTER.SUPPLIER_STAFF_DETAIL, element: <LazyWrapper><SupplierStaff /></LazyWrapper> },
              { path: ROUTER.SUPPLIER_SCHOOLS, element: <LazyWrapper><SupplierSchools /></LazyWrapper> },
              { path: ROUTER.SUPPLIER_SCHOOL_DETAIL, element: <LazyWrapper><SupplierSchools /></LazyWrapper> },
              { path: ROUTER.SUPPLIER_CONTRACT_TERMINATIONS, element: <LazyWrapper><ContractTerminations /></LazyWrapper> },
              { path: ROUTER.SUPPLIER_CONTRACT_TERMINATION_DETAIL, element: <LazyWrapper><ContractTerminations /></LazyWrapper> },
              { path: ROUTER.SUPPLIER_CONTRACT_SOURCE_REQUESTS, element: <LazyWrapper><ContractSourceRequests /></LazyWrapper> },
            ],
          },
          { path: ROUTER.SUPPLIER_ORDERS, element: <LazyWrapper><SupplyOrders /></LazyWrapper> },
          { path: ROUTER.SUPPLIER_ORDER_DETAIL, element: <LazyWrapper><SupplyOrders /></LazyWrapper> },
          { path: ROUTER.SUPPLIER_SUPPLY_FORECAST, element: <LazyWrapper><SupplyForecast /></LazyWrapper> },
          { path: ROUTER.SUPPLIER_DELIVERIES, element: <LazyWrapper><SupplierDeliveries /></LazyWrapper> },
          { path: ROUTER.SUPPLIER_DELIVERY_CREATE, element: <LazyWrapper><SupplierDeliveries mode="create" /></LazyWrapper> },
          { path: ROUTER.SUPPLIER_DELIVERY_DETAIL, element: <LazyWrapper><SupplierDeliveries /></LazyWrapper> },
          { path: ROUTER.SUPPLIER_RECORD_CORRECTIONS, element: <LazyWrapper><RecordCorrections scope="supplier" /></LazyWrapper> },
          { path: ROUTER.SUPPLIER_COMPLAINTS, element: <LazyWrapper><SupplierComplaints /></LazyWrapper> },
          { path: ROUTER.SUPPLIER_COMPLAINT_DETAIL, element: <LazyWrapper><SupplierComplaints /></LazyWrapper> },
          // v2.1 (E23): quyết định chế tài của chính NCC, chỉ đọc — quản trị và nhân viên NCC
          {
            element: (
              <RoleRoute
                allowedRoles={[ROLES.INGREDIENT_SUPPLIER_ADMIN, ROLES.INGREDIENT_SUPPLIER_STAFF]}
              />
            ),
            children: [
              {
                path: ROUTER.SUPPLIER_ENFORCEMENT_DECISIONS,
                element: <LazyWrapper><SupplierEnforcementDecisions /></LazyWrapper>,
              },
            ],
          },
        ],
      },
    ],
  },

  // 6. Phân hệ SCHOOL (Bảo vệ: Cổng SCHOOL + phân quyền chi tiết từng Role)
  {
    element: (
      <LazyWrapper>
        <RoleRoute allowedOrg={ORG_TYPES.SCHOOL} />
      </LazyWrapper>
    ),
    children: [
      {
        element: <MainLayout type="SCHOOL" />,
        children: [
          // Tổng quan trường học
          {
            path: ROUTER.SCHOOL_OVERVIEW,
            element: <LazyWrapper><SchoolOverview /></LazyWrapper>,
          },

          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_ADMINISTRATION]} />,
            children: [
              { path: ROUTER.SCHOOL_ADMINISTRATION, element: <LazyWrapper><SchoolAdministration /></LazyWrapper> },
              { path: ROUTER.SCHOOL_ACCOUNT_CREATE, element: <LazyWrapper><SchoolAccountCreate /></LazyWrapper> },
              { path: ROUTER.SCHOOL_ACCOUNT_EDIT, element: <LazyWrapper><SchoolAccountEdit /></LazyWrapper> },
              { path: ROUTER.SCHOOL_AUDIT_LOGS, element: <LazyWrapper><AuditLogs /></LazyWrapper> },
            ],
          },

          // Ghi blockchain của trường: Quản trị trường đổi, Ban Giám hiệu xem (BC-08)
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_ADMINISTRATION, ROLES.SCHOOL_MANAGEMENT_BOARD]} />,
            children: [
              { path: ROUTER.SCHOOL_BLOCKCHAIN_POLICY, element: <LazyWrapper><BlockchainPolicy /></LazyWrapper> },
            ],
          },

          // Duyệt thực đơn: Ban Giám Hiệu
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_MANAGEMENT_BOARD]} />,
            children: [
              { path: ROUTER.SCHOOL_MENU_APPROVAL, element: <LazyWrapper><MenuApproval /></LazyWrapper> },
            ],
          },

          // Phân hệ Dinh dưỡng học đường: chỉ Nhân viên Dinh dưỡng (BE không cấp quyền kiểm nhận, dị ứng cho Hành chính)
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_NUTRITION_OFFICER]} />,
            children: [
              { path: ROUTER.SCHOOL_HEALTH_OVERVIEW, element: <LazyWrapper><HealthOverview /></LazyWrapper> },
              { path: ROUTER.SCHOOL_HEALTH_ALLERGY, element: <LazyWrapper><HealthAllergy /></LazyWrapper> },
            ],
          },

          // Danh mục món ăn: Nhân viên Dinh dưỡng
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_NUTRITION_OFFICER]} />,
            children: [
              { path: ROUTER.SCHOOL_DISH_CATALOG, element: <LazyWrapper><DishCatalog /></LazyWrapper> },
            ],
          },

          // Lập thực đơn & cảnh báo dị ứng: Nhân viên Dinh dưỡng, BGH, Bếp
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_NUTRITION_OFFICER, ROLES.SCHOOL_MANAGEMENT_BOARD, ROLES.SCHOOL_KITCHEN_STAFF]} />,
            children: [
              { path: ROUTER.SCHOOL_MENU_PLANNING, element: <LazyWrapper><MenuPlanning /></LazyWrapper> },
              { path: ROUTER.SCHOOL_MENU_CREATE, element: <LazyWrapper><CreateMenu /></LazyWrapper> },
              { path: ROUTER.SCHOOL_MENU_DETAIL, element: <LazyWrapper><MenuDetail /></LazyWrapper> },
              { path: ROUTER.SCHOOL_MENU_EDIT, element: <LazyWrapper><EditMenu /></LazyWrapper> },
            ],
          },

          // Kiểm tra nguyên liệu đầu vào: Y tế, Ban Phụ huynh, Kho, Nhân viên Bếp (Đánh giá nguyên liệu)
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_NUTRITION_OFFICER, ROLES.PARENTS_COMMITTEE, ROLES.INGREDIENT_MANAGEMENT, ROLES.SCHOOL_KITCHEN_STAFF]} />,
            children: [
              { path: ROUTER.SCHOOL_INGREDIENT_INSPECT, element: <LazyWrapper><IngredientInspect /></LazyWrapper> },
              { path: `${ROUTER.SCHOOL_INGREDIENT_INSPECT}/:id`, element: <LazyWrapper><IngredientInspect /></LazyWrapper> },
            ],
          },

          // Vận hành Bếp ăn: chỉ Nhân viên Bếp (BE không cấp quyền bếp cho Hành chính)
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_KITCHEN_STAFF]} />,
            children: [
              { path: ROUTER.SCHOOL_KITCHEN_COOKING, element: <LazyWrapper><KitchenCooking /></LazyWrapper> },
              { path: ROUTER.SCHOOL_KITCHEN_MENU, element: <LazyWrapper><KitchenMenu /></LazyWrapper> },
              { path: ROUTER.SCHOOL_KITCHEN_BATCHES, element: <LazyWrapper><KitchenBatches /></LazyWrapper> },
              { path: ROUTER.SCHOOL_KITCHEN_BATCH_CREATE, element: <LazyWrapper><KitchenCreateBatch /></LazyWrapper> },
              { path: ROUTER.SCHOOL_KITCHEN_CREATE_BATCH, element: <LazyWrapper><KitchenCreateBatch /></LazyWrapper> },
              { path: ROUTER.SCHOOL_KITCHEN_BATCH_CREATE_SEPARATE, element: <LazyWrapper><KitchenCreateBatchSeparate /></LazyWrapper> },
              { path: ROUTER.SCHOOL_KITCHEN_CREATE_BATCH_SEPARATE, element: <LazyWrapper><KitchenCreateBatchSeparate /></LazyWrapper> },
              { path: ROUTER.SCHOOL_KITCHEN_BATCH_DETAIL, element: <LazyWrapper><KitchenBatchDetail /></LazyWrapper> },
              { path: ROUTER.SCHOOL_KITCHEN_MEAL_ALLOCATION, element: <LazyWrapper><KitchenMealAllocation /></LazyWrapper> },
              { path: ROUTER.SCHOOL_KITCHEN_SAMPLES, element: <LazyWrapper><KitchenSamples /></LazyWrapper> },
              { path: ROUTER.SCHOOL_KITCHEN_SAMPLES_DATE, element: <LazyWrapper><KitchenSamples /></LazyWrapper> },
              { path: ROUTER.SCHOOL_KITCHEN_HANDOVER, element: <LazyWrapper><KitchenCooking /></LazyWrapper> },
            ],
          },

          // Tủ lưu mẫu: chỉ Nhân viên Bếp (khớp quyền retained_sample.* ở backend)
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_KITCHEN_STAFF]} />,
            children: [
              { path: ROUTER.SCHOOL_KITCHEN_SAMPLE_STORAGE, element: <LazyWrapper><SampleStorage /></LazyWrapper> },
              // Cấu hình tỷ lệ hao hụt (quyền ingredient_waste_rate.manage ở backend)
              { path: ROUTER.SCHOOL_KITCHEN_WASTE_RATES, element: <LazyWrapper><KitchenWasteRates /></LazyWrapper> },
            ],
          },

          // Truy xuất nguồn gốc bữa ăn: chỉ Ban giám hiệu
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_MANAGEMENT_BOARD]} />,
            children: [
              { path: ROUTER.SCHOOL_KITCHEN_TRACEABILITY, element: <LazyWrapper><Traceability /></LazyWrapper> },
              { path: ROUTER.SCHOOL_REVERSE_TRACE, element: <LazyWrapper><ReverseTrace /></LazyWrapper> },
              { path: ROUTER.SCHOOL_RECORD_CORRECTIONS, element: <LazyWrapper><RecordCorrections /></LazyWrapper> },
            ],
          },

          // Giáo viên chủ nhiệm: tổng quan lớp, báo suất ăn, dị ứng lớp
          {
            element: <RoleRoute allowedRoles={[ROLES.HOMEROOM_TEACHER]} />,
            children: [
              { path: ROUTER.SCHOOL_HOMEROOM_OVERVIEW, element: <LazyWrapper><HomeroomOverview /></LazyWrapper> },
              { path: ROUTER.SCHOOL_DAILY_CONFIRM, element: <LazyWrapper><DailyMealConfirm /></LazyWrapper> },
              { path: ROUTER.SCHOOL_HOMEROOM_ALLERGIES, element: <LazyWrapper><HomeroomAllergies /></LazyWrapper> },
            ],
          },

          // Phân hệ Quản lý Kho & Nguyên liệu: Bộ phận nguyên liệu / kho
          {
            element: <RoleRoute allowedRoles={[ROLES.INGREDIENT_MANAGEMENT]} />,
            children: [
              { path: ROUTER.SCHOOL_INGREDIENT_CATALOG, element: <LazyWrapper><SchoolIngredientCatalog /></LazyWrapper> },
              { path: ROUTER.SCHOOL_WAREHOUSE, element: <LazyWrapper><WarehouseManage /></LazyWrapper> },
              { path: ROUTER.SCHOOL_INGREDIENT_ORDERS, element: <LazyWrapper><IngredientOrders /></LazyWrapper> },
              { path: ROUTER.SCHOOL_ORDER_TRACKING, element: <Navigate to={`${ROUTER.SCHOOL_WAREHOUSE}?tab=orders`} replace /> },

              { path: ROUTER.SCHOOL_INGREDIENT_REPORTS, element: <LazyWrapper><IngredientReports /></LazyWrapper> },
            ],
          },

          // Phản ánh bữa ăn: Ban Phụ huynh, GVCN, Ban Giám hiệu
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_MANAGEMENT_BOARD]} />,
            children: [
              { path: ROUTER.SCHOOL_SUPPLIERS, element: <LazyWrapper><SupplierRelationships /></LazyWrapper> },
              { path: ROUTER.SCHOOL_CONTRACT_SOURCE_REQUESTS, element: <LazyWrapper><ContractSourceRequests /></LazyWrapper> },
              { path: ROUTER.SCHOOL_CLASS_ASSIGNMENT, element: <LazyWrapper><ClassAssignment /></LazyWrapper> },
              { path: ROUTER.SCHOOL_CLASSES, element: <Navigate to={ROUTER.SCHOOL_CLASS_ASSIGNMENT} replace /> },
              { path: ROUTER.SCHOOL_GRADES, element: <LazyWrapper><SchoolGrades /></LazyWrapper> },
              { path: ROUTER.SCHOOL_COOKING_MODE, element: <LazyWrapper><CookingMode /></LazyWrapper> },
              { path: ROUTER.SCHOOL_BATCH1_ORDER_MODE, element: <LazyWrapper><Batch1OrderMode /></LazyWrapper> },
              { path: ROUTER.SCHOOL_MEALS, element: <LazyWrapper><SchoolMeals /></LazyWrapper> },
              { path: ROUTER.SCHOOL_MEAL_TIMES, element: <LazyWrapper><MealServingTimes /></LazyWrapper> },
              { path: ROUTER.SCHOOL_SAMPLE_POLICY, element: <LazyWrapper><SamplePolicy /></LazyWrapper> },
              { path: ROUTER.SCHOOL_ACADEMIC_YEARS, element: <LazyWrapper><AcademicYearConfiguration /></LazyWrapper> },
              { path: ROUTER.SCHOOL_DELIVERY_INSPECTION_ROLES, element: <LazyWrapper><DeliveryInspectionRoles /></LazyWrapper> },
            ],
          },
          // Chấm dứt hợp đồng NCC: BGH gửi/rút/xác nhận và chọn nguyên liệu thay thế; Dinh dưỡng & Ban quản lý nguyên liệu nhận cảnh báo và chỉ xem
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_MANAGEMENT_BOARD, ROLES.SCHOOL_NUTRITION_OFFICER, ROLES.INGREDIENT_MANAGEMENT]} />,
            children: [
              { path: ROUTER.SCHOOL_CONTRACT_TERMINATIONS, element: <LazyWrapper><ContractTerminations /></LazyWrapper> },
              { path: ROUTER.SCHOOL_CONTRACT_TERMINATION_DETAIL, element: <LazyWrapper><ContractTerminations /></LazyWrapper> },
            ],
          },
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_MANAGEMENT_BOARD]} />,
            children: [
              { path: ROUTER.SCHOOL_MEAL_FEEDBACK, element: <LazyWrapper><MealFeedback /></LazyWrapper> },
              { path: ROUTER.SCHOOL_MEAL_FEEDBACK_DETAIL, element: <LazyWrapper><MealFeedback /></LazyWrapper> },
            ],
          },
          {
            element: <RoleRoute allowedRoles={[ROLES.HOMEROOM_TEACHER, ROLES.PARENTS_COMMITTEE]} />,
            children: [
              { path: ROUTER.SCHOOL_MEAL_COMPLAINTS, element: <LazyWrapper><MealComplaints /></LazyWrapper> },
              { path: ROUTER.SCHOOL_MEAL_COMPLAINT_DETAIL, element: <LazyWrapper><MealComplaints /></LazyWrapper> },
            ],
          },
          // Phản ánh chất lượng nguyên liệu (C02): BGH, Bếp, Dinh dưỡng
          {
            element: <RoleRoute allowedRoles={[ROLES.SCHOOL_MANAGEMENT_BOARD, ROLES.SCHOOL_KITCHEN_STAFF, ROLES.SCHOOL_NUTRITION_OFFICER]} />,
            children: [
              { path: ROUTER.SCHOOL_INGREDIENT_FEEDBACK, element: <LazyWrapper><IngredientFeedback /></LazyWrapper> },
              { path: ROUTER.SCHOOL_INGREDIENT_FEEDBACK_DETAIL, element: <LazyWrapper><IngredientFeedback /></LazyWrapper> },
            ],
          },
          // Khiếu nại chuyển ATTP (C05): chỉ phụ huynh gửi/theo dõi; BGH không xem (specs/board-escalation-view)
          {
            element: <RoleRoute allowedRoles={[ROLES.PARENTS_COMMITTEE]} />,
            children: [
              { path: ROUTER.SCHOOL_AUTHORITY_COMPLAINTS, element: <LazyWrapper><AuthorityComplaints basePath={ROUTER.SCHOOL_AUTHORITY_COMPLAINTS} /></LazyWrapper> },
              { path: ROUTER.SCHOOL_AUTHORITY_COMPLAINT_DETAIL, element: <LazyWrapper><AuthorityComplaints basePath={ROUTER.SCHOOL_AUTHORITY_COMPLAINTS} /></LazyWrapper> },
            ],
          },
          // Báo cáo ngộ độc: Phụ huynh, GVCN, BGH
          {
            element: <RoleRoute allowedRoles={[ROLES.PARENTS_COMMITTEE, ROLES.HOMEROOM_TEACHER, ROLES.SCHOOL_MANAGEMENT_BOARD]} />,
            children: [
              { path: ROUTER.SCHOOL_INCIDENTS, element: <LazyWrapper><FoodSafetyIncidents /></LazyWrapper> },
              { path: ROUTER.SCHOOL_INCIDENT_DETAIL, element: <LazyWrapper><FoodSafetyIncidents /></LazyWrapper> },
            ],
          },
        ],
      },
    ],
  },

  // 7. Trang lỗi 403 & 404
  {
    path: ROUTER.FORBIDDEN,
    element: <LazyWrapper><Forbidden /></LazyWrapper>,
  },
  {
    path: "*",
    element: <LazyWrapper><NotFound /></LazyWrapper>,
  },
]

function AppRouter() {
  const element = useRoutes(routes)
  return element
}

export default AppRouter
