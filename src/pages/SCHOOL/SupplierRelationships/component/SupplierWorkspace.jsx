import React, { useContext, useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { displayName } from "src/lib/displayName"
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Radio,
  Pagination,
  Skeleton,
  TextField,
  Tooltip,
} from "@mui/material"
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Building2,
  History,
  Truck,
  Info,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from "lucide-react"
import Service from "src/services/SupplierRelationshipService"
import notice from "src/components/Notice"
import RelationshipStatus from "./RelationshipStatus"
import SuppliedIngredients from "./SuppliedIngredients"
import { HANDLING_KIND_OPTIONS } from "src/constants/ui"
import {
  contractItems,
  dryStockMissingKind,
  handlingChanges,
  handlingPayload,
  handlingText,
  missingHandling as findMissingHandling,
  toHandlingKind,
  toHandlingMap,
} from "src/lib/ingredientHandling"
import DateFieldVN from "src/components/Common/DateFieldVN"
import RequestTerminationDialog from "src/components/ContractTermination/RequestTerminationDialog"
import SupplierReplacementDialog from "./SupplierReplacementDialog"
import { ROLES } from "src/constants/roles"
import { StoreContext } from "src/contexts"
import { dayText, matchesVietnameseText } from "src/lib/contractTermination"
import { FilterPills } from "src/components/ListToolbar"
import ROUTER from "src/router/ROUTER"

const LINE_PAGE_SIZE = 10
import ContractTerminationService from "src/services/ContractTerminationService"
import ContractSourceService, {
  getSourceOriginMeta,
} from "src/services/ContractSourceService"

const dateText = (value) =>
  value ? new Date(value).toLocaleDateString("vi-VN") : "—"
const vietnamToday = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })
// Cùng quy tắc với BE (supplier-onboarding.rules) để báo lỗi ngay khi nhập
const contractDateErrors = ({ signedOn, startsOn, endsOn }, today) => ({
  signedOn: signedOn > today ? "Ngày ký không được ở tương lai" : "",
  endsOn:
    endsOn && startsOn && endsOn < startsOn
      ? "Phải từ ngày hiệu lực trở đi"
      : endsOn && endsOn < today
        ? "Hợp đồng đã hết hạn"
        : "",
})
// Đồng bộ kiểm tra điều kiện kích hoạt trên form nháp (kể cả khi chưa bấm Lưu nháp)
const buildDraftIssues = ({
  form,
  basis,
  today,
  documents,
  certifications,
  missingHandlingCount,
  allIngredients,
}) => {
  const issues = []
  const on = form.startsOn && form.startsOn > today ? form.startsOn : today
  if (!form.signedOn || form.signedOn > today)
    issues.push("Chưa có ngày ký hợp lệ.")
  if (!form.startsOn || !form.endsOn)
    issues.push("Chưa đủ thời hạn hợp đồng.")
  else if (form.startsOn > form.endsOn)
    issues.push("Thời hạn hợp đồng không hợp lệ.")
  else if (form.startsOn > on || form.endsOn < on)
    issues.push("Hợp đồng chưa có hiệu lực hoặc đã hết hạn tại ngày áp dụng.")
  if (!form.ingredientIds.length)
    issues.push("Chưa chọn nguyên liệu được phép cung cấp.")
  else if (missingHandlingCount > 0)
    issues.push(`Chưa chọn loại xử lý cho ${missingHandlingCount} nguyên liệu.`)
  if (!documents.some((file) => file.kind === "SIGNED_CONTRACT"))
    issues.push("Chưa tải bản hợp đồng đã ký.")
  if (basis === "exemption") {
    if (!form.exemptionNote?.trim())
      issues.push("Chọn chứng nhận ATTP của NCC hoặc ghi căn cứ miễn cấp.")
    else if (!documents.some((file) => file.kind === "COMPLIANCE"))
      issues.push("Chưa tải minh chứng miễn cấp/thẩm định cơ sở.")
  } else {
    const cert = certifications.find((item) => item.id === form.certificationId)
    if (!cert)
      issues.push("Chọn chứng nhận ATTP của NCC hoặc ghi căn cứ miễn cấp.")
    else {
      const issued = cert.issuedDate?.slice(0, 10)
      const expiry = cert.expiryDate?.slice(0, 10)
      if (
        cert.status !== "ACTIVE" ||
        (issued && issued > on) ||
        (expiry && expiry < on)
      )
        issues.push("Chứng nhận không còn hiệu lực tại ngày áp dụng.")
    }
  }
  const hasInactive = form.ingredientIds.some((id) => {
    const ing = allIngredients.find((item) => item.id === id)
    return ing && ing.status && ing.status !== "ACTIVE"
  })
  if (hasInactive) issues.push("Có nguyên liệu trong hợp đồng đã ngừng hoạt động.")
  return issues
}
// Trạng thái hiển thị theo ngày: hợp đồng đã kích hoạt có thể chưa đến hoặc đã quá hạn
const contractStatusText = (item, today) => {
  if (item.status === "DRAFT") return "Nháp"
  if (item.status === "CLOSED") return "Đã đóng"
  if (item.endsOn && item.endsOn.slice(0, 10) < today) return "Hết hạn"
  if (item.startsOn && item.startsOn.slice(0, 10) > today) return "Chưa đến hiệu lực"
  return "Đang hiệu lực"
}
const documentLabels = {
  SIGNED_CONTRACT: {
    label: "Hợp đồng đã ký",
    hint: "Bản hợp đồng chính thức đã ký giữa Nhà trường và NCC",
    required: true,
  },
  // Chỉ cần khi NCC được miễn cấp; nếu chọn chứng nhận NCC đã đăng thì không phải tải lại.
  COMPLIANCE: {
    label: "Minh chứng miễn cấp / thẩm định cơ sở",
    hint: "Văn bản chứng minh NCC được miễn cấp giấy chứng nhận ATTP hoặc biên bản thẩm định cơ sở",
    required: true,
    exemptionOnly: true,
  },
  APPENDIX: {
    label: "Tài liệu khác",
    hint: "Bảng giá, điều kiện giao nhận… (nếu có)",
    required: false,
  },
}
// Chứng nhận được coi là còn hiệu lực khi đang ACTIVE và chưa quá hạn dùng
const certValid = (cert, today) =>
  cert.status === "ACTIVE" &&
  !(cert.expiryDate && cert.expiryDate.slice(0, 10) < today)
const actionLabels = {
  LINKED: "Thiết lập liên kết",
  CONTRACT_ACTIVATED: "Kích hoạt hợp đồng",
  CONTRACT_CLOSED: "Đóng hợp đồng",
  CONTRACT_TERMINATION_REQUESTED: "Yêu cầu chấm dứt hợp đồng",
  CONTRACT_TERMINATION_WITHDRAWN: "Rút yêu cầu chấm dứt",
  SUSPENDED: "Tạm dừng hợp tác",
  RESUMED: "Khôi phục hợp tác",
  UNLINKED: "Ngừng liên kết",
  INGREDIENT_HANDLING_CHANGED: "Đổi loại nguyên liệu",
}
const toSourcesMap = (items = []) =>
  Object.fromEntries(
    (items || []).map((item) => [
      item.ingredientId,
      Array.isArray(item.approvedSources)
        ? item.approvedSources
            .map((src) => src.sourceFacilityId || src.id)
            .filter(Boolean)
            .sort()
        : Array.isArray(item.sourceFacilityIds)
          ? [...item.sourceFacilityIds].sort()
          : [],
    ]),
  )

const toForm = (contract) => ({
  signedOn: contract?.signedOn?.slice(0, 10) || "",
  startsOn: contract?.startsOn?.slice(0, 10) || "",
  endsOn: contract?.endsOn?.slice(0, 10) || "",
  scopeNote: contract?.scopeNote || "",
  certificationId: contract?.certificationId || "",
  exemptionNote: contract?.exemptionNote || "",
  ingredientIds: (contract?.items || [])
    .map((item) => item.ingredientId)
    .sort(),
  // Loại (Dùng ngay / Lưu kho – Đồ khô / Lưu kho – Gia vị) theo từng nguyên liệu, lưu dạng giá trị gộp;
  // bắt buộc, không có giá trị ngầm định
  handling: toHandlingMap(contract?.items),
  // GĐ4 (D18): Danh sách sourceFacilityIds[] được chọn cho từng dòng nguyên liệu khi lập/sửa hợp đồng
  sourcesByIngredient: toSourcesMap(contract?.items),
})
// So sánh chỉ theo các nguyên liệu đang chọn để giữ lựa chọn cũ khi bỏ chọn rồi chọn lại
const formKey = (form) =>
  JSON.stringify({
    ...form,
    handling: form.ingredientIds.map((id) => form.handling[id] || ""),
    sourcesByIngredient: form.ingredientIds.map(
      (id) => (form.sourcesByIngredient?.[id] || []).slice().sort(),
    ),
  })
const contractBody = ({ handling, ingredientIds, sourcesByIngredient, ...rest }) => ({
  ...rest,
  items: contractItems(ingredientIds, handling, sourcesByIngredient),
})

// Nút xem từng tệp giấy chứng nhận ATTP; tệp được mở qua URL ký tạm thời do BE cấp.
function CertificateDocumentButtons({ cert, label, variant, openingId, onOpen }) {
  const documents = Array.isArray(cert.documents) ? cert.documents : []
  return documents.map((doc) => (
    <Button
      key={doc.id}
      size="small"
      variant={variant}
      startIcon={
        openingId === doc.id ? (
          <CircularProgress size={14} color="inherit" />
        ) : (
          <ExternalLink size={14} />
        )
      }
      disabled={Boolean(openingId)}
      onClick={(event) => {
        event.stopPropagation()
        onOpen(cert, doc)
      }}
    >
      {documents.length > 1 ? displayName(doc.fileName) || label : label}
    </Button>
  ))
}

function SupplierWorkspace({ supplierId, intent, onClose, onChanged }) {
  const [data, setData] = useState(null)
  const [tab, setTab] = useState(intent === "link" ? 1 : 0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [contract, setContract] = useState(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(toForm(null))
  const [basis, setBasis] = useState("certificate")
  const [ingredientSearch, setIngredientSearch] = useState("")
  // Nhóm nguyên liệu đang mở (mặc định thu gọn để danh sách dài không kéo hết hộp thoại)
  const [expandedCats, setExpandedCats] = useState(() => new Set())
  // Bảng "Loại và nguồn cung": tìm, lọc và phân trang
  const [lineSearch, setLineSearch] = useState("")
  const [lineFilter, setLineFilter] = useState("ALL")
  const [linePage, setLinePage] = useState(1)
  const [confirmActivate, setConfirmActivate] = useState(false)
  const [decision, setDecision] = useState(null)
  const [reason, setReason] = useState("")
  const [confirmLeave, setConfirmLeave] = useState(false)
  // specs/supplier-contract-termination: yêu cầu chấm dứt đang chờ của từng hợp đồng
  const [pendingTerminations, setPendingTerminations] = useState([])
  const [terminating, setTerminating] = useState(false)
  const [replacementData, setReplacementData] = useState(null)
  const [replacementOpen, setReplacementOpen] = useState(false)
  // Đổi loại nguyên liệu của hợp đồng đang hiệu lực: ingredientId → giá trị gộp đang sửa
  const [handlingDraft, setHandlingDraft] = useState({})
  const [handlingConfirm, setHandlingConfirm] = useState(false)
  const [handlingError, setHandlingError] = useState("")
  const [openingDocumentId, setOpeningDocumentId] = useState("")
  const { userStore } = useContext(StoreContext)
  const navigate = useNavigate()
  const lock = useRef(false)
  const canMap = userStore?.user?.role === ROLES.SCHOOL_MANAGEMENT_BOARD

  const selectContract = (value) => {
    setContract(value)
    setForm(toForm(value))
    setBasis(value?.exemptionNote ? "exemption" : "certificate")
    setEditing(true)
    setError("")
    setHandlingDraft({})
    setHandlingConfirm(false)
    setHandlingError("")
    setLinePage(1)
  }
  const newDraft = () => {
    selectContract(null)
    setTab(1)
  }

  useEffect(() => {
    let active = true
    Service.getDetail(supplierId)
      .then((response) => {
        if (!active) return
        setData(response.data)
        const selected =
          response.data.contracts.find((item) => item.status === "DRAFT") ||
          response.data.contracts[0]
        if (selected) selectContract(selected)
        else if (intent === "link" && response.data.canManage)
          selectContract(null)
      })
      .catch((failure) => {
        if (active)
          setError(
            failure?.response?.data?.message ||
              "Không thể tải hồ sơ nhà cung cấp.",
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [supplierId, intent])

  useEffect(() => {
    const controller = new AbortController()
    ContractTerminationService.list({ status: "PENDING" }, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted)
          setPendingTerminations(response.data || [])
      })
      .catch(() => {})
    return () => controller.abort()
  }, [supplierId])

  const loadReplacementOpportunities = async (signal) => {
    if (!canMap) {
      setReplacementData(null)
      return null
    }
    try {
      const response = await ContractTerminationService.replacementOpportunities(
        supplierId,
        signal,
      )
      if (!signal?.aborted) setReplacementData(response.data || null)
      return response.data || null
    } catch {
      return null
    }
  }

  useEffect(() => {
    if (!canMap || !data?.relationships?.some((item) => item.status === "ACTIVE")) {
      setReplacementData(null)
      return undefined
    }
    const controller = new AbortController()
    loadReplacementOpportunities(controller.signal)
    return () => controller.abort()
  }, [supplierId, canMap, data?.relationships])

  const refresh = async (id) => {
    const response = await Service.getDetail(supplierId)
    setData(response.data)
    if (id) {
      const updated = response.data.contracts.find((item) => item.id === id)
      if (updated) selectContract(updated)
    }
    onChanged()
  }
  const run = async (operation) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError("")
    try {
      await operation()
    } catch (failure) {
      setError(
        failure?.response?.data?.message ||
          failure.message ||
          "Chưa thực hiện được. Vui lòng thử lại.",
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const setField = (key, value) => {
    setForm((previous) => {
      const next = { ...previous, [key]: value }
      // Đa số hợp đồng có hiệu lực từ ngày ký: tự điền nếu chưa nhập
      if (key === "signedOn" && !previous.startsOn) next.startsOn = value
      return next
    })
  }
  const dirty =
    Boolean(contract?.id) &&
    formKey(form) !== formKey(toForm(contract))
  const closeWorkspace = () => {
    if (busy) return
    const unsaved =
      dirty ||
      (!contract?.id &&
        editing &&
        Object.entries(form).some(([key, value]) =>
          key === "handling"
            ? false
            : Array.isArray(value)
              ? value.length
              : Boolean(value),
        ))
    if (unsaved) setConfirmLeave(true)
    else onClose()
  }
  const draft = !contract?.id || contract.status === "DRAFT"
  const canEdit = Boolean(data?.canManage && draft && !busy)
  const today = vietnamToday()
  const dateErrors = draft
    ? contractDateErrors(form, today)
    : { signedOn: "", endsOn: "" }
  const datesInvalid = Boolean(dateErrors.signedOn || dateErrors.endsOn)
  const currentRelationship = data?.relationships.find((item) =>
    ["ACTIVE", "SUSPENDED"].includes(item.status),
  )
  const pendingTermination = pendingTerminations.find(
    (item) => item.contract.id === contract?.id,
  )
  const startsLater =
    contract?.startsOn && contract.startsOn.slice(0, 10) > today
  const visibleDocumentKinds = Object.entries(documentLabels).filter(
    ([, config]) => !config.exemptionOnly || basis === "exemption",
  )

  // Nhóm nguyên liệu theo Danh mục (category)
  const groupedIngredients = useMemo(() => {
    const all = data?.supplier?.ingredients || []
    const query = ingredientSearch.toLowerCase().trim()
    const groups = {}
    for (const item of all) {
      const matchesSearch =
        !query ||
        item.name?.toLowerCase().includes(query) ||
        item.category?.toLowerCase().includes(query)
      if (!matchesSearch) continue

      const rawCat = item.category?.trim() || "Nhóm nguyên liệu khác"
      const catName = rawCat === "Thịt" ? "Thịt tươi" : rawCat
      if (!groups[catName]) groups[catName] = []
      groups[catName].push(item)
    }
    return groups
  }, [data?.supplier?.ingredients, ingredientSearch])

  const allIngredients = data?.supplier?.ingredients || []
  const activeSourceFacilities = useMemo(
    () =>
      (data?.supplier?.sourceFacilities || []).filter(
        (fac) => !fac.status || fac.status === "ACTIVE",
      ),
    [data?.supplier?.sourceFacilities],
  )
  const [addingSourceForItem, setAddingSourceForItem] = useState(null) // { ingredientId, ingredientName }
  const [selectedAddSourceId, setSelectedAddSourceId] = useState("")
  const missingHandling = findMissingHandling(form.ingredientIds, form.handling)
  const displayIssues = draft
    ? !contract?.id || dirty
      ? buildDraftIssues({
          form,
          basis,
          today,
          documents: contract?.documents || [],
          certifications: data?.supplier?.supplierCertifications || [],
          missingHandlingCount: missingHandling.length,
          allIngredients,
        })
      : contract.issues || []
    : contract?.issues || []
  const setHandling = (ingredientId, value) =>
    setForm((previous) => ({
      ...previous,
      handling: { ...previous.handling, [ingredientId]: value },
    }))
  const toggleItemSource = (ingredientId, facilityId) =>
    setForm((previous) => {
      const current = previous.sourcesByIngredient?.[ingredientId] || []
      const next = current.includes(facilityId)
        ? current.filter((id) => id !== facilityId)
        : [...current, facilityId].sort()
      return {
        ...previous,
        sourcesByIngredient: {
          ...(previous.sourcesByIngredient || {}),
          [ingredientId]: next,
        },
      }
    })

  const handleAddApprovedSource = () => {
    if (!contract?.id || !addingSourceForItem?.ingredientId || !selectedAddSourceId) return
    run(async () => {
      await ContractSourceService.addContractItemSource(
        contract.id,
        addingSourceForItem.ingredientId,
        selectedAddSourceId,
      )
      setAddingSourceForItem(null)
      setSelectedAddSourceId("")
      await refresh(contract.id)
      notice({ msg: "Đã thêm nguồn cung vào hợp đồng", isSuccess: true })
    })
  }

  const handleRemoveApprovedSource = (ingredientId, sourceFacilityId) => {
    if (!contract?.id) return
    run(async () => {
      await ContractSourceService.removeContractItemSource(
        contract.id,
        ingredientId,
        sourceFacilityId,
      )
      await refresh(contract.id)
      notice({ msg: "Đã gỡ nguồn cung khỏi hợp đồng", isSuccess: true })
    })
  }

  const toggleCategory = (catName) => {
    if (!canEdit) return
    const catItems = allIngredients.filter((item) => {
      const rawCat = item.category?.trim() || "Nhóm nguyên liệu khác"
      return (rawCat === "Thịt" ? "Thịt tươi" : rawCat) === catName
    })
    const catIds = catItems.map((item) => item.id)
    const allSelected = catIds.every((id) => form.ingredientIds.includes(id))

    let nextIds
    if (allSelected) {
      nextIds = form.ingredientIds.filter((id) => !catIds.includes(id))
    } else {
      nextIds = Array.from(new Set([...form.ingredientIds, ...catIds])).sort()
    }
    setField("ingredientIds", nextIds)
  }

  const selectAllIngredients = () => {
    if (!canEdit) return
    const allIds = allIngredients.map((item) => item.id).sort()
    setField("ingredientIds", allIds)
  }

  const clearAllIngredients = () => {
    if (!canEdit) return
    setField("ingredientIds", [])
  }

  // Lưu nháp và trả về hợp đồng đã lưu
  const persistDraft = async () => {
    if (datesInvalid) throw new Error("Vui lòng sửa lỗi ngày trước khi lưu.")
    if (missingHandling.length)
      throw new Error(
        `Chọn loại (Dùng ngay, Lưu kho – Đồ khô hoặc Lưu kho – Gia vị) cho ${missingHandling.length} nguyên liệu trước khi lưu.`,
      )
    const response = await Service.saveDraft(
      {
        ...contractBody(form),
        ...(contract?.id ? { revision: contract.revision } : { supplierId }),
      },
      contract?.id,
    )
    return response.data
  }
  // Tài liệu gắn vào hợp đồng đã lưu: tự lưu nháp trước nếu chưa lưu/có thay đổi
  const ensureSaved = async () =>
    !contract?.id || dirty ? (await persistDraft()).id : contract.id

  const save = () =>
    run(async () => {
      await refresh((await persistDraft()).id)
      notice({ msg: "Đã lưu nháp hợp đồng", isSuccess: true })
    })

  const upload = (kind, file) => {
    if (!file) return
    run(async () => {
      if (file.size > 10 * 1024 * 1024) throw new Error("Tệp tối đa 10 MB.")
      const id = await ensureSaved()
      const response = await Service.upload(id, kind, file)
      await refresh(response.data.id)
      notice({ msg: "Đã lưu nháp và tải lên tài liệu", isSuccess: true })
    })
  }

  const removeDocument = (fileId) =>
    run(async () => {
      const id = await ensureSaved()
      await Service.removeDocument(fileId)
      await refresh(id)
    })

  const activate = () =>
    run(async () => {
      const target = !contract?.id || dirty ? await persistDraft() : contract
      if (!contract?.id || dirty) {
        setContract(target)
        setForm(toForm(target))
      }
      const response = await Service.activate(target.id, target.revision)
      setConfirmActivate(false)
      await refresh(response.data.id)
      notice({
        msg:
          currentRelationship?.status === "SUSPENDED"
            ? "Đã kích hoạt hợp đồng (đang tạm dừng hợp tác)"
            : "Đã kích hoạt hợp đồng",
        isSuccess: true,
      })
      await loadReplacementOpportunities()
    })

  const decide = () =>
    run(async () => {
      if (!reason.trim()) throw new Error("Vui lòng nhập lý do.")
      await Service.changeRelationship(
        decision.id,
        decision.type,
        reason.trim(),
      )
      await refresh(contract?.id)
      setDecision(null)
      setReason("")
      notice({ msg: "Đã cập nhật", isSuccess: true })
    })

  const saveHandling = async (items) => {
    await Service.updateIngredientHandling(supplierId, items)
    await refresh(contract?.id)
    notice({ msg: "Đã cập nhật loại nguyên liệu", isSuccess: true })
  }

  // Loại nguyên liệu của hợp đồng đang hiệu lực lấy theo cấu hình hiện tại của trường (suppliedIngredients)
  const activeContract = Boolean(!draft && contract?.status === "ACTIVE")
  const suppliedById = useMemo(
    () =>
      new Map(
        (data?.suppliedIngredients || []).map((item) => [item.ingredientId, item]),
      ),
    [data?.suppliedIngredients],
  )
  const handlingItems = activeContract
    ? form.ingredientIds.map((id) => suppliedById.get(id)).filter(Boolean)
    : []
  const handlingValues = {
    ...Object.fromEntries(
      handlingItems.map((item) => [item.ingredientId, toHandlingKind(item)]),
    ),
    ...handlingDraft,
  }
  const pendingHandling = handlingChanges(handlingItems, handlingValues)
  const handlingMissingKind = pendingHandling.length
    ? dryStockMissingKind(handlingItems, handlingValues)
    : []
  const canEditActiveHandling = Boolean(
    activeContract && data?.canManage && !busy,
  )
  const confirmHandling = async () => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setHandlingError("")
    try {
      await saveHandling(handlingPayload(pendingHandling))
      setHandlingConfirm(false)
      setHandlingDraft({})
    } catch (failure) {
      setHandlingError(
        failure?.response?.data?.message ||
          failure?.message ||
          "Không thể lưu loại nguyên liệu.",
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  // Mở tab trước rồi mới gán URL ký để trình duyệt không chặn cửa sổ bật lên
  const openCertificateDocument = async (cert, doc) => {
    if (openingDocumentId) return
    const popup = window.open("", "_blank")
    if (popup) popup.opener = null
    setOpeningDocumentId(doc.id)
    setError("")
    try {
      const response = await Service.getCertificationDocument(
        supplierId,
        cert.id,
        doc.id,
      )
      const url = response?.data?.url
      if (!url) throw new Error("Không thể mở tài liệu. Vui lòng thử lại sau.")
      if (popup) popup.location.href = url
      else window.open(url, "_blank", "noopener,noreferrer")
    } catch (failure) {
      popup?.close()
      setError(
        failure?.response?.data?.message ||
          failure?.message ||
          "Không thể mở tài liệu. Vui lòng thử lại sau.",
      )
    } finally {
      setOpeningDocumentId("")
    }
  }

  // Bảng "Loại và nguồn cung theo từng nguyên liệu": tính trạng thái từng dòng để lọc và phân trang.
  const lineRows = form.ingredientIds.map((ingId) => {
    const ingMeta = allIngredients.find((item) => item.id === ingId)
    const savedItem = (contract?.items || []).find(
      (item) => item.ingredientId === ingId,
    )
    const approved = Array.isArray(savedItem?.approvedSources)
      ? savedItem.approvedSources
      : []
    const draftSources = form.sourcesByIngredient?.[ingId] || []
    const supplied = suppliedById.get(ingId)
    return {
      ingId,
      name: ingMeta?.name || savedItem?.ingredientName || "Nguyên liệu",
      missing: draft ? draftSources.length === 0 : approved.length === 0,
      kind: draft
        ? form.handling[ingId] || ""
        : supplied
          ? handlingValues[ingId] || ""
          : form.handling[ingId] || "",
    }
  })
  const lineCounts = {
    ALL: lineRows.length,
    MISSING: lineRows.filter((row) => row.missing).length,
    ...Object.fromEntries(
      HANDLING_KIND_OPTIONS.map((option) => [
        option.value,
        lineRows.filter((row) => row.kind === option.value).length,
      ]),
    ),
  }
  const filteredLineRows = lineRows.filter(
    (row) =>
      (lineFilter === "ALL" ||
        (lineFilter === "MISSING" ? row.missing : row.kind === lineFilter)) &&
      (!lineSearch.trim() || matchesVietnameseText(row.name, lineSearch.trim())),
  )
  const linePageCount = Math.max(
    1,
    Math.ceil(filteredLineRows.length / LINE_PAGE_SIZE),
  )
  const currentLinePage = Math.min(linePage, linePageCount)
  const pagedLineIds = filteredLineRows
    .slice(
      (currentLinePage - 1) * LINE_PAGE_SIZE,
      currentLinePage * LINE_PAGE_SIZE,
    )
    .map((row) => row.ingId)
  const allCatNames = Object.keys(groupedIngredients)
  const allCatsOpen =
    allCatNames.length > 0 && allCatNames.every((name) => expandedCats.has(name))
  const toggleCat = (name) =>
    setExpandedCats((previous) => {
      const next = new Set(previous)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })

  const openDecision = (type, id, title) => {
    setDecision({ type, id, title })
    setReason("")
  }

  return (
    <>
      <Dialog
        open
        onClose={closeWorkspace}
        maxWidth="lg"
        fullWidth
        scroll="paper"
        className="supplier-workspace-dialog"
      >
        <DialogTitle component="div" className="supplier-dialog-title-wrapper">
          <div className="supplier-dialog-title">
            <div className="supplier-dialog-title__main">
              <span className="supplier-dialog-title__icon" aria-hidden="true">
                <Truck size={20} />
              </span>
              <div>
                <h2>{displayName(data?.supplier.name) || "Hồ sơ nhà cung cấp"}</h2>
                <div className="supplier-dialog-title__meta">
                  <small>
                    {data?.supplier.taxCode
                      ? `Mã số thuế: ${displayName(data.supplier.taxCode)}`
                      : "Hồ sơ liên kết & hợp đồng cung cấp thực phẩm"}
                  </small>
                  {currentRelationship && (
                    <RelationshipStatus status={currentRelationship.status} />
                  )}
                </div>
              </div>
            </div>
            <IconButton
              aria-label="Đóng hồ sơ"
              disabled={busy}
              onClick={closeWorkspace}
            >
              <X />
            </IconButton>
          </div>
        </DialogTitle>
        <div className="supplier-workspace-tabs">
          <FilterPills
            ariaLabel="Mục trong hồ sơ nhà cung cấp"
            value={String(tab)}
            onChange={(id) => setTab(Number(id))}
            items={[
              { id: "0", label: "Hồ sơ NCC", icon: <Building2 size={15} /> },
              { id: "1", label: "Hợp đồng của trường", icon: <FileText size={15} /> },
              { id: "2", label: "Lịch sử hợp tác", icon: <History size={15} /> },
            ]}
          />
        </div>
        <DialogContent dividers className="supplier-workspace-content">
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {!loading &&
            canMap &&
            replacementData?.terminations?.length > 0 && (
              <Alert
                severity="info"
                sx={{ mb: 2 }}
                action={
                  <Button
                    color="inherit"
                    size="small"
                    variant="outlined"
                    onClick={() => setReplacementOpen(true)}
                  >
                    Chọn nguyên liệu thay thế
                  </Button>
                }
              >
                Nhà cung cấp này có mặt hàng phù hợp để thay thế cho{" "}
                <strong>
                  {replacementData.terminations.reduce(
                    (sum, item) => sum + item.items.length,
                    0,
                  )}
                </strong>{" "}
                nguyên liệu từ hợp đồng cũ đã kết thúc.
              </Alert>
            )}
          {loading ? (
            <Skeleton variant="rounded" height={400} />
          ) : (
            data && (
              <>
                {tab === 0 && (
                  <div className="supplier-profile">
                    <section className="supplier-section-block">
                      <h3>Thông tin doanh nghiệp</h3>
                      <dl>
                        <div>
                          <dt>Trạng thái</dt>
                          <dd>
                            {data.supplier.status === "ACTIVE"
                              ? "Đang hoạt động"
                              : "Ngừng hoạt động"}
                          </dd>
                        </div>
                        <div>
                          <dt>Địa chỉ</dt>
                          <dd>{data.supplier.address || "Chưa cập nhật"}</dd>
                        </div>
                        <div>
                          <dt>Địa bàn trụ sở</dt>
                          <dd>
                            {[
                              data.supplier.location?.name,
                              data.supplier.location?.parent?.name,
                            ]
                              .filter(Boolean)
                              .join(", ") || "Chưa cập nhật"}
                          </dd>
                        </div>
                        <div>
                          <dt>Điện thoại</dt>
                          <dd>{data.supplier.phone || "Chưa cập nhật"}</dd>
                        </div>
                        <div>
                          <dt>Email</dt>
                          <dd>{data.supplier.email || "Chưa cập nhật"}</dd>
                        </div>
                        <div>
                          <dt>Khu vực giao hàng</dt>
                          <dd>
                            {data.supplier.serviceAreas
                              .map((item) => item.location.name)
                              .join(", ") || "Chưa khai báo"}
                          </dd>
                        </div>
                      </dl>
                    </section>
                    <section className="supplier-section-block">
                      <h3>Giấy chứng nhận ATTP của NCC</h3>
                      {data.supplier.supplierCertifications.length ? (
                        <div className="supplier-cert-grid">
                          {data.supplier.supplierCertifications.map((cert) => (
                            <article className="supplier-evidence-card" key={cert.id}>
                              <div className="supplier-evidence-card__header">
                                <strong>{displayName(cert.certificationType)}</strong>
                                <Chip
                                  size="small"
                                  label={
                                    certValid(cert, today)
                                      ? "Còn hiệu lực"
                                      : "Hết hiệu lực"
                                  }
                                  color={certValid(cert, today) ? "success" : "default"}
                                  variant="outlined"
                                />
                              </div>
                              <p className="supplier-evidence-card__number">
                                Số: {displayName(cert.certificateNo)}
                              </p>
                              <p className="supplier-evidence-card__expiry">
                                Hạn dùng: {dateText(cert.expiryDate)}
                              </p>
                              <CertificateDocumentButtons
                                cert={cert}
                                label="Xem tài liệu công bố"
                                variant="outlined"
                                openingId={openingDocumentId}
                                onOpen={openCertificateDocument}
                              />
                            </article>
                          ))}
                        </div>
                      ) : (
                        <Alert severity="info">
                          NCC chưa đăng giấy chứng nhận ATTP nào. Nếu NCC được miễn cấp, khi tạo hợp đồng cần ghi căn cứ và tải minh chứng.
                        </Alert>
                      )}
                    </section>
                    {/* Chỉ hiện khi trường đang liên kết với NCC (kể cả đang tạm dừng hợp tác) */}
                    {currentRelationship && data.suppliedIngredients && (
                      <SuppliedIngredients items={data.suppliedIngredients} />
                    )}
                    <section className="supplier-section-block">
                      <h3>Nơi sản xuất / nuôi trồng</h3>
                      {data.supplier.sourceFacilities.length ? (
                        data.supplier.sourceFacilities.map((item) => (
                          <p key={item.id}>
                            <strong>{displayName(item.name)}</strong>
                            <br />
                            {item.address}
                          </p>
                        ))
                      ) : (
                        <p className="supplier-help">NCC chưa khai báo nơi sản xuất / nuôi trồng.</p>
                      )}
                    </section>
                    {data.canManage && data.supplier.status === "ACTIVE" && (
                      <Button
                        variant="contained"
                        onClick={() => {
                          if (!editing) newDraft()
                          else setTab(1)
                        }}
                      >
                        {data.contracts.length ? "Xem hợp đồng" : "Tạo hợp đồng"}
                      </Button>
                    )}
                  </div>
                )}
                {tab === 1 && (
                  <div className="supplier-contract-workflow">
                    <div className="supplier-partnership-bar">
                      <div>
                        <small>
                          Mỗi lần ký mới hoặc gia hạn là một hợp đồng riêng. Chấm dứt hợp đồng không làm mất các hợp đồng đã lưu.
                        </small>
                      </div>
                      {/* BUG-14: bỏ "Tạm dừng hợp tác"/"Ngừng liên kết" (dùng Chấm dứt hợp đồng); chỉ còn khôi phục liên kết đang tạm dừng. */}
                      {data.canManage &&
                        currentRelationship?.status === "SUSPENDED" && (
                          <div className="supplier-row-actions">
                            <Button
                              variant="outlined"
                              size="small"
                              disabled={busy}
                              onClick={() =>
                                openDecision(
                                  "resume",
                                  currentRelationship.id,
                                  "Khôi phục hợp tác",
                                )
                              }
                            >
                              Khôi phục hợp tác
                            </Button>
                          </div>
                        )}
                    </div>
                    {!!currentRelationship && !data.contracts.length && (
                      <Alert severity="warning">
                        Chưa có hợp đồng với NCC này. Cần tạo và kích hoạt hợp đồng trước khi đặt hàng.
                      </Alert>
                    )}
                    {currentRelationship?.status === "SUSPENDED" && (
                      <Alert severity="warning">
                        Đang tạm dừng hợp tác. Thêm hợp đồng mới không tự mở lại đặt hàng; bấm &ldquo;Khôi phục hợp tác&rdquo; để đặt hàng tiếp.
                      </Alert>
                    )}

                    {(data.contracts.length > 0 || data.canManage) && (
                      <div className="supplier-contract-picker">
                        {data.contracts.length > 0 ? (
                          <TextField
                            select
                            size="small"
                            label="Xem hợp đồng"
                            value={contract?.id || "new"}
                            onChange={(event) =>
                              selectContract(
                                data.contracts.find(
                                  (item) => item.id === event.target.value,
                                ),
                              )
                            }
                          >
                            {!contract?.id && (
                              <MenuItem value="new" disabled>
                                Đang soạn hợp đồng mới (chưa lưu)
                              </MenuItem>
                            )}
                            {data.contracts.map((item) => (
                              <MenuItem key={item.id} value={item.id}>
                                {displayName(item.number) || "Chưa đặt số"} ·{" "}
                                {item.startsOn || item.endsOn
                                  ? `${dateText(item.startsOn)} – ${dateText(item.endsOn)} · `
                                  : ""}
                                {contractStatusText(item, today)}
                              </MenuItem>
                            ))}
                          </TextField>
                        ) : (
                          <span className="supplier-help">
                            {editing ? "Đang soạn hợp đồng mới (chưa lưu)" : ""}
                          </span>
                        )}
                        {data.canManage && (
                          <Button
                            variant="outlined"
                            size="small"
                            startIcon={<Plus size={16} />}
                            disabled={
                              busy ||
                              data.supplier.status !== "ACTIVE" ||
                              (editing && !contract?.id)
                            }
                            onClick={newDraft}
                          >
                            Tạo hợp đồng
                          </Button>
                        )}
                      </div>
                    )}

                    {editing ? (
                      <>
                        {!draft && (
                          <Alert severity="info">
                            Hợp đồng đã kích hoạt không sửa được thông tin chính để giữ đúng dữ liệu truy xuất nguồn gốc. BGH vẫn có thể thêm hoặc gỡ nguồn cung đã duyệt cho từng nguyên liệu bên dưới.
                          </Alert>
                        )}
                        {contract?.missingApprovedSources && (
                          <Alert severity="warning">
                            <strong>Hợp đồng có nguyên liệu chưa đăng ký nguồn cung — chưa thể cung ứng.</strong>{" "}
                            Hãy chọn nguồn cung cho các nguyên liệu trong hợp đồng hoặc duyệt yêu cầu bổ sung nguồn cung từ nhà cung cấp.
                          </Alert>
                        )}
                        {contract?.status === "ACTIVE" && startsLater && (
                          <Alert severity="info">
                            Hợp đồng có hiệu lực từ ngày {dateText(contract.startsOn)}. Chỉ đặt được đơn giao từ ngày này trở đi.
                          </Alert>
                        )}

                        {/* Section 1: Thông tin chung hợp đồng */}
                        <section className="supplier-section-block">
                          <div className="supplier-section-block__header">
                            <FileText size={18} className="supplier-section-icon" />
                            <div>
                              <h3>1. Thời hạn hợp đồng</h3>
                              <p className="supplier-help">
                                Chọn ngày ký và thời gian hợp đồng có hiệu lực. Ngày hiệu lực có thể ở tương lai, ví dụ khi ký gia hạn trước; số hợp đồng do hệ thống tự cấp.
                              </p>
                            </div>
                          </div>
                          <div className="supplier-contract-fields">
                            <DateFieldVN
                              size="small"
                              label="Ngày ký hợp đồng"
                              value={form.signedOn}
                              disabled={!canEdit}
                              onChange={(val) => setField("signedOn", val)}
                              error={Boolean(dateErrors.signedOn)}
                              helperText={dateErrors.signedOn}
                              max={today}
                            />
                            <DateFieldVN
                              size="small"
                              label="Hiệu lực từ"
                              value={form.startsOn}
                              disabled={!canEdit}
                              onChange={(val) => setField("startsOn", val)}
                            />
                            <DateFieldVN
                              size="small"
                              label="Hiệu lực đến"
                              value={form.endsOn}
                              disabled={!canEdit}
                              onChange={(val) => setField("endsOn", val)}
                              error={Boolean(dateErrors.endsOn)}
                              helperText={dateErrors.endsOn}
                              min={form.startsOn > today ? form.startsOn : today}
                            />
                          </div>
                        </section>

                        {/* Section 2: Nguyên liệu được phép cung cấp (Grouped by Category) */}
                        <section className="supplier-section-block">
                          <div className="supplier-section-block__header">
                            <UtensilsCrossed size={18} className="supplier-section-icon" />
                            <div style={{ flex: 1 }}>
                              <div className="supplier-scope-title-row">
                                <h3>2. Nguyên liệu được đặt theo hợp đồng</h3>
                                <Chip
                                  size="small"
                                  label={`Đã chọn ${form.ingredientIds.length}/${allIngredients.length} mặt hàng`}
                                  color={form.ingredientIds.length > 0 ? "primary" : "default"}
                                  variant="outlined"
                                />
                              </div>
                              <p className="supplier-help">
                                Bếp chỉ đặt được những nguyên liệu được chọn ở đây. Mỗi nguyên liệu
                                cần chọn loại: &ldquo;Dùng ngay&rdquo; (đồ tươi chế biến trong ngày),
                                &ldquo;Lưu kho – Đồ khô&rdquo; (gạo, mì, sữa… dùng nhiều ngày) hoặc
                                &ldquo;Lưu kho – Gia vị&rdquo; (muối, nước mắm… chỉ dùng làm gia vị).
                              </p>
                            </div>
                          </div>

                          {/* Toolbar tìm kiếm & chọn nhanh */}
                          <div className="supplier-scope-toolbar">
                            <TextField
                              size="small"
                              placeholder="Tìm nhanh mặt hàng hoặc nhóm nguyên liệu…"
                              value={ingredientSearch}
                              onChange={(e) => setIngredientSearch(e.target.value)}
                              slotProps={{
                                input: {
                                  startAdornment: (
                                    <InputAdornment position="start">
                                      <Search size={16} />
                                    </InputAdornment>
                                  ),
                                  endAdornment: ingredientSearch && (
                                    <InputAdornment position="end">
                                      <IconButton size="small" onClick={() => setIngredientSearch("")}>
                                        <X size={14} />
                                      </IconButton>
                                    </InputAdornment>
                                  ),
                                },
                              }}
                              className="supplier-scope-search"
                            />
                            {allCatNames.length > 0 && !ingredientSearch.trim() && (
                              <Button
                                size="small"
                                variant="text"
                                onClick={() =>
                                  setExpandedCats(
                                    allCatsOpen ? new Set() : new Set(allCatNames),
                                  )
                                }
                              >
                                {allCatsOpen ? "Thu gọn tất cả nhóm" : "Mở tất cả nhóm"}
                              </Button>
                            )}
                            {canEdit && (
                              <div className="supplier-scope-actions">
                                <Button
                                  size="small"
                                  variant="outlined"
                                  onClick={selectAllIngredients}
                                >
                                  Chọn tất cả
                                </Button>
                                <Button
                                  size="small"
                                  variant="text"
                                  color="inherit"
                                  disabled={!form.ingredientIds.length}
                                  onClick={clearAllIngredients}
                                >
                                  Bỏ chọn tất cả
                                </Button>
                              </div>
                            )}
                          </div>

                          {/* Danh sách các nhóm nguyên liệu */}
                          {Object.keys(groupedIngredients).length > 0 ? (
                            <div className="supplier-categories-container">
                              {Object.entries(groupedIngredients).map(([catName, items]) => {
                                const selectedInCat = items.filter((item) =>
                                  form.ingredientIds.includes(item.id),
                                )
                                const allInCatSelected =
                                  items.length > 0 && selectedInCat.length === items.length
                                const someInCatSelected =
                                  selectedInCat.length > 0 && !allInCatSelected

                                // Đang tìm kiếm thì mở mọi nhóm khớp; ngược lại theo lựa chọn mở/thu gọn của người dùng.
                                const expanded =
                                  Boolean(ingredientSearch.trim()) || expandedCats.has(catName)
                                return (
                                  <div
                                    className={`supplier-category-card${expanded ? " is-open" : ""}`}
                                    key={catName}
                                  >
                                    <div className="supplier-category-card__header">
                                      <button
                                        type="button"
                                        className="supplier-category-card__title"
                                        aria-expanded={expanded}
                                        onClick={() => toggleCat(catName)}
                                      >
                                        <ChevronDown
                                          size={16}
                                          className="supplier-category-card__chevron"
                                        />
                                        <strong>{catName}</strong>
                                        <span className="supplier-category-card__count">
                                          Đã chọn {selectedInCat.length}/{items.length}
                                        </span>
                                      </button>
                                      {canEdit && (
                                        <FormControlLabel
                                          control={
                                            <Checkbox
                                              size="small"
                                              checked={allInCatSelected}
                                              indeterminate={someInCatSelected}
                                              onChange={() => toggleCategory(catName)}
                                            />
                                          }
                                          label="Chọn toàn bộ nhóm này"
                                          className="supplier-category-card__toggle"
                                        />
                                      )}
                                    </div>
                                    {expanded && (
                                    <div className="supplier-category-card__items">
                                      {items.map((item) => {
                                        const isSelected = form.ingredientIds.includes(item.id)
                                        return (
                                          <div
                                            key={item.id}
                                            className={`supplier-ingredient-checkbox ${isSelected ? "is-selected" : ""}`}
                                            onClick={() => {
                                              if (!canEdit) return
                                              setField(
                                                "ingredientIds",
                                                (isSelected
                                                  ? form.ingredientIds.filter((id) => id !== item.id)
                                                  : [...form.ingredientIds, item.id]
                                                ).sort(),
                                              )
                                            }}
                                          >
                                            <Checkbox
                                              size="small"
                                              checked={isSelected}
                                              disabled={!canEdit}
                                              tabIndex={-1}
                                            />
                                            <div className="supplier-ingredient-info">
                                              <span className="supplier-ingredient-name">
                                                {displayName(item.name)}
                                              </span>
                                              <span className="supplier-ingredient-unit">
                                                {item.defaultUnit}
                                              </span>
                                            </div>
                                          </div>
                                        )
                                      })}
                                    </div>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          ) : (
                            <div className="supplier-empty-scope">
                              <p>Không tìm thấy mặt hàng nào phù hợp với từ khóa &ldquo;{ingredientSearch}&rdquo;.</p>
                            </div>
                          )}

                          <TextField
                            fullWidth
                            multiline
                            minRows={2}
                            size="small"
                            label="Ghi chú điều kiện cung cấp (nếu có)"
                            placeholder="Ví dụ: Quy cách giao hàng vào sáng sớm, rau củ còn nguyên cuống tươi..."
                            value={canEdit ? form.scopeNote : displayName(form.scopeNote)}
                            disabled={!canEdit}
                            onChange={(event) =>
                                setField("scopeNote", event.target.value)
                            }
                          />

                          {/* Loại và nguồn cung theo từng nguyên liệu của hợp đồng (BUG-8 B8-3) */}
                          <div className="supplier-contract-lines">
                            <div className="supplier-contract-lines__head">
                              <strong>
                                Loại và nguồn cung theo từng nguyên liệu ({form.ingredientIds.length} mặt hàng)
                              </strong>
                              {contract?.id && (
                                <Button
                                  component={Link}
                                  to={ROUTER.SCHOOL_CONTRACT_SOURCE_REQUESTS}
                                  size="small"
                                  variant="text"
                                >
                                  Xem yêu cầu bổ sung từ NCC
                                </Button>
                              )}
                            </div>
                            <p className="supplier-help">
                              {draft
                                ? "Chọn loại và các cơ sở nguồn cung đang hoạt động của NCC cho từng nguyên liệu trước khi lưu/kích hoạt hợp đồng."
                                : "Hợp đồng đang hiệu lực: BGH có thể đổi loại nguyên liệu, thêm hoặc gỡ nguồn cung đã duyệt."}
                            </p>
                            {canEdit && missingHandling.length > 0 && (
                              <Alert severity="warning">
                                Còn {missingHandling.length} nguyên liệu chưa chọn loại Dùng ngay /
                                Lưu kho – Đồ khô / Lưu kho – Gia vị.
                              </Alert>
                            )}
                            {draft && form.ingredientIds.length > 0 && activeSourceFacilities.length === 0 && (
                              <Alert severity="warning">
                                NCC chưa khai báo cơ sở nguồn cung đang hoạt động nào.
                              </Alert>
                            )}

                            {form.ingredientIds.length === 0 ? (
                              <p className="supplier-help">Chọn ít nhất 1 nguyên liệu ở trên để cấu hình loại và nguồn cung.</p>
                            ) : (
                              <>
                              <div className="supplier-lines-toolbar">
                                <FilterPills
                                  ariaLabel="Lọc nguyên liệu theo loại và nguồn cung"
                                  value={lineFilter}
                                  onChange={(id) => {
                                    setLineFilter(id)
                                    setLinePage(1)
                                  }}
                                  items={[
                                    { id: "ALL", label: "Tất cả", count: lineCounts.ALL },
                                    { id: "MISSING", label: "Chưa có nguồn", count: lineCounts.MISSING },
                                    ...HANDLING_KIND_OPTIONS.map((option) => ({
                                      id: option.value,
                                      label: option.label,
                                      count: lineCounts[option.value],
                                    })),
                                  ]}
                                />
                                <TextField
                                  size="small"
                                  placeholder="Tìm nguyên liệu…"
                                  value={lineSearch}
                                  onChange={(event) => {
                                    setLineSearch(event.target.value)
                                    setLinePage(1)
                                  }}
                                  slotProps={{
                                    input: {
                                      startAdornment: (
                                        <InputAdornment position="start">
                                          <Search size={16} />
                                        </InputAdornment>
                                      ),
                                    },
                                  }}
                                  className="supplier-lines-search"
                                />
                              </div>
                              {filteredLineRows.length === 0 && (
                                <p className="supplier-help">Không có nguyên liệu phù hợp với bộ lọc.</p>
                              )}
                              <ul className="supplier-contract-lines__list">
                                {pagedLineIds.map((ingId) => {
                                  const ingMeta = allIngredients.find((i) => i.id === ingId)
                                  const savedItem = (contract?.items || []).find(
                                    (it) => it.ingredientId === ingId,
                                  )
                                  const ingredientName =
                                    ingMeta?.name || savedItem?.ingredientName || "Nguyên liệu"
                                  const approvedSources = Array.isArray(savedItem?.approvedSources)
                                    ? savedItem.approvedSources
                                    : []
                                  const selectedIdsForDraft =
                                    form.sourcesByIngredient?.[ingId] || []
                                  const isMissing = draft
                                    ? selectedIdsForDraft.length === 0
                                    : approvedSources.length === 0
                                  const supplied = suppliedById.get(ingId)
                                  const handlingEditable = draft
                                    ? canEdit
                                    : Boolean(canEditActiveHandling && supplied)
                                  const handlingValue = draft
                                    ? form.handling[ingId] || ""
                                    : supplied
                                      ? handlingValues[ingId] || ""
                                      : form.handling[ingId] || ""
                                  const handlingChanged = !draft && pendingHandling.some(
                                    (change) => change.ingredientId === ingId,
                                  )
                                  const handlingInvalid =
                                    (draft && canEdit && !handlingValue) ||
                                    handlingMissingKind.includes(ingId)

                                  return (
                                    <li
                                      key={ingId}
                                      className={`supplier-contract-line${isMissing ? " is-missing" : ""}`}
                                    >
                                      <div className="supplier-contract-line__name">
                                        <strong>{displayName(ingredientName)}</strong>
                                        {ingMeta?.defaultUnit && (
                                          <span className="supplier-ingredient-unit">
                                            {ingMeta.defaultUnit}
                                          </span>
                                        )}
                                      </div>
                                      <div className="supplier-contract-line__handling">
                                        {handlingEditable ? (
                                          <TextField
                                            select
                                            size="small"
                                            fullWidth
                                            required={draft}
                                            value={handlingValue}
                                            error={handlingInvalid}
                                            onChange={(event) =>
                                              draft
                                                ? setHandling(ingId, event.target.value)
                                                : setHandlingDraft((previous) => ({
                                                    ...previous,
                                                    [ingId]: event.target.value,
                                                  }))
                                            }
                                            slotProps={{
                                              select: {
                                                displayEmpty: true,
                                                renderValue: (value) =>
                                                  value ? handlingText(value) : "Chọn loại",
                                              },
                                              htmlInput: {
                                                "aria-label": `Loại của ${displayName(ingredientName)}`,
                                              },
                                            }}
                                            className="supplier-ingredient-handling"
                                          >
                                            {HANDLING_KIND_OPTIONS.map((option) => (
                                              <MenuItem key={option.value} value={option.value}>
                                                {option.label}
                                              </MenuItem>
                                            ))}
                                          </TextField>
                                        ) : (
                                          <span className="supplier-contract-line__kind">
                                            {handlingText(handlingValue)}
                                          </span>
                                        )}
                                        {handlingChanged && (
                                          <span className="supplier-contract-line__changed">Chưa lưu</span>
                                        )}
                                      </div>
                                      <div className="supplier-contract-line__sources">
                                        {draft ? (
                                          activeSourceFacilities.map((fac) => {
                                            const checked = selectedIdsForDraft.includes(fac.id)
                                            return (
                                              <Chip
                                                key={fac.id}
                                                size="small"
                                                clickable={canEdit}
                                                label={displayName(fac.name)}
                                                color={checked ? "primary" : "default"}
                                                variant={checked ? "filled" : "outlined"}
                                                icon={checked ? <Check size={14} /> : undefined}
                                                disabled={!canEdit}
                                                onClick={() => {
                                                  if (canEdit) toggleItemSource(ingId, fac.id)
                                                }}
                                              />
                                            )
                                          })
                                        ) : approvedSources.length === 0 ? (
                                          <span className="supplier-contract-line__warning">
                                            Chưa có nguồn cung nào được duyệt — chưa thể cung ứng nguyên liệu này.
                                          </span>
                                        ) : (
                                          approvedSources.map((src) => {
                                            const facId = src.sourceFacilityId || src.id
                                            const originMeta = getSourceOriginMeta(src.origin)
                                            const isSuspended = Boolean(src.suspended || src.isSuspended)
                                            return (
                                              <Chip
                                                key={facId}
                                                size="small"
                                                color={isSuspended ? "error" : "default"}
                                                variant={isSuspended ? "filled" : "outlined"}
                                                label={`${displayName(src.name || src.sourceFacilityName)}${src.origin ? ` · ${originMeta.label}` : ""}${isSuspended ? " · Đang bị đình chỉ" : ""}`}
                                                onDelete={
                                                  data.canManage && contract?.status === "ACTIVE" && !busy
                                                    ? () => handleRemoveApprovedSource(ingId, facId)
                                                    : undefined
                                                }
                                              />
                                            )
                                          })
                                        )}
                                        {!draft && data.canManage && contract?.status === "ACTIVE" && (
                                          <Button
                                            size="small"
                                            variant="text"
                                            startIcon={<Plus size={14} />}
                                            disabled={busy || activeSourceFacilities.length === 0}
                                            onClick={() => {
                                              setAddingSourceForItem({
                                                ingredientId: ingId,
                                                ingredientName,
                                                existingIds: new Set(
                                                  approvedSources.map(
                                                    (s) => s.sourceFacilityId || s.id,
                                                  ),
                                                ),
                                              })
                                              setSelectedAddSourceId("")
                                            }}
                                          >
                                            Thêm nguồn
                                          </Button>
                                        )}
                                      </div>
                                    </li>
                                  )
                                })}
                              </ul>
                              {filteredLineRows.length > LINE_PAGE_SIZE && (
                                <div className="supplier-lines-pagination">
                                  <span>
                                    {(currentLinePage - 1) * LINE_PAGE_SIZE + 1}–
                                    {Math.min(currentLinePage * LINE_PAGE_SIZE, filteredLineRows.length)}{" "}
                                    trong {filteredLineRows.length} nguyên liệu
                                  </span>
                                  <Pagination
                                    size="small"
                                    shape="rounded"
                                    color="primary"
                                    count={linePageCount}
                                    page={currentLinePage}
                                    onChange={(_, value) => setLinePage(value)}
                                  />
                                </div>
                              )}
                              </>
                            )}

                            {canEditActiveHandling && handlingItems.length > 0 && (
                              <div className="supplier-contract-lines__actions">
                                {handlingMissingKind.length > 0 && (
                                  <span className="supplier-contract-line__warning">
                                    Chọn Lưu kho – Đồ khô hoặc Lưu kho – Gia vị cho {handlingMissingKind.length} nguyên liệu lưu kho trước khi lưu.
                                  </span>
                                )}
                                <Button
                                  size="small"
                                  variant="text"
                                  color="inherit"
                                  disabled={busy || !Object.keys(handlingDraft).length}
                                  onClick={() => setHandlingDraft({})}
                                >
                                  Hoàn tác
                                </Button>
                                <Button
                                  size="small"
                                  variant="contained"
                                  disabled={
                                    busy ||
                                    !pendingHandling.length ||
                                    handlingMissingKind.length > 0
                                  }
                                  onClick={() => {
                                    setHandlingError("")
                                    setHandlingConfirm(true)
                                  }}
                                >
                                  Lưu loại nguyên liệu
                                </Button>
                              </div>
                            )}
                          </div>
                        </section>

                        {/* Section 3: Căn cứ hồ sơ pháp lý / ATTP của Nhà cung cấp */}
                        <section className="supplier-section-block">
                          <div className="supplier-section-block__header">
                            <ShieldCheck size={18} className="supplier-section-icon" />
                            <div>
                              <h3>3. Chứng nhận ATTP</h3>
                              <p className="supplier-help">
                                NCC tự đăng giấy chứng nhận ATTP trên hệ thống. Nhà trường xem bản gốc và chọn giấy còn hiệu lực cho hợp đồng này. Không cần tải lại.
                              </p>
                            </div>
                          </div>

                          <div className="supplier-basis-selector">
                            <div className="supplier-basis-tabs">
                              <Button
                                size="small"
                                variant={basis === "certificate" ? "contained" : "outlined"}
                                onClick={() => {
                                  setBasis("certificate")
                                  setField("exemptionNote", "")
                                }}
                                disabled={!canEdit}
                              >
                                Chứng nhận ATTP của NCC
                              </Button>
                              <Button
                                size="small"
                                variant={basis === "exemption" ? "contained" : "outlined"}
                                onClick={() => {
                                  setBasis("exemption")
                                  setField("certificationId", "")
                                }}
                                disabled={!canEdit}
                              >
                                NCC được miễn cấp giấy chứng nhận
                              </Button>
                            </div>

                            {basis === "certificate" ? (
                              <div className="supplier-cert-picker-area">
                                {data.supplier.supplierCertifications.length > 0 ? (
                                  <div className="supplier-cert-grid">
                                    {data.supplier.supplierCertifications.map((cert) => {
                                      const isSelected = form.certificationId === cert.id
                                      const isExpired = cert.expiryDate && cert.expiryDate < today
                                      return (
                                        <div
                                          key={cert.id}
                                          className={`supplier-cert-card ${isSelected ? "is-selected" : ""}`}
                                          onClick={() => {
                                            if (canEdit) setField("certificationId", cert.id)
                                          }}
                                        >
                                          <div className="supplier-cert-card__top">
                                            <Radio
                                              checked={isSelected}
                                              disabled={!canEdit}
                                              size="small"
                                              tabIndex={-1}
                                            />
                                            <div style={{ flex: 1 }}>
                                              <strong className="supplier-cert-card__type">
                                                {displayName(cert.certificationType)}
                                              </strong>
                                              <p className="supplier-cert-card__no">
                                                Số: {displayName(cert.certificateNo)}
                                              </p>
                                            </div>
                                            <Chip
                                              size="small"
                                              label={
                                                isExpired
                                                  ? "Đã hết hạn"
                                                  : cert.status === "ACTIVE"
                                                    ? "Còn hiệu lực"
                                                    : "Ngừng hoạt động"
                                              }
                                              color={
                                                !isExpired && cert.status === "ACTIVE"
                                                  ? "success"
                                                  : "error"
                                              }
                                              variant="outlined"
                                            />
                                          </div>
                                          <div className="supplier-cert-card__bottom">
                                            <span className="supplier-cert-card__date">
                                              Hạn dùng: {dateText(cert.expiryDate)}
                                            </span>
                                            <CertificateDocumentButtons
                                              cert={cert}
                                              label="Xem bản gốc NCC tải"
                                              variant="text"
                                              openingId={openingDocumentId}
                                              onOpen={openCertificateDocument}
                                            />
                                          </div>
                                        </div>
                                      )
                                    })}
                                  </div>
                                ) : (
                                  <Alert severity="warning">
                                    NCC chưa đăng giấy chứng nhận ATTP nào. Hãy đề nghị NCC đăng trong hồ sơ của họ, hoặc chọn &ldquo;NCC được miễn cấp giấy chứng nhận&rdquo; nếu NCC thuộc diện được miễn.
                                  </Alert>
                                )}
                              </div>
                            ) : (
                              <div className="supplier-exemption-area">
                                <TextField
                                  fullWidth
                                  size="small"
                                  label="Căn cứ miễn cấp"
                                  helperText="Tải văn bản minh chứng ở mục 4 bên dưới."
                                  placeholder="Ví dụ: Cơ sở sản xuất ban đầu nhỏ lẻ, thuộc diện miễn theo Điều 12 Nghị định 15/2018/NĐ-CP"
                                  value={canEdit ? form.exemptionNote : displayName(form.exemptionNote)}
                                  disabled={!canEdit}
                                  onChange={(event) =>
                                    setField("exemptionNote", event.target.value)
                                  }
                                  multiline
                                  minRows={2}
                                />
                              </div>
                            )}
                          </div>
                        </section>

                        {/* Section 4: Tài liệu đính kèm hợp đồng */}
                        <section className="supplier-section-block">
                          <div className="supplier-section-block__header">
                            <FileCheck2 size={18} className="supplier-section-icon" />
                            <div>
                              <h3>4. Tài liệu đính kèm</h3>
                              <p className="supplier-help">
                                Bản scan hợp đồng đã ký và giấy tờ liên quan. PDF, PNG hoặc JPEG, tối đa 10 MB mỗi tệp.
                              </p>
                            </div>
                          </div>

                          {draft && data.canManage && (
                            <>
                              <p className="supplier-help" style={{ marginBottom: 12 }}>
                                Khi tải tệp, hợp đồng sẽ được tự lưu nháp.
                              </p>
                              <div className="supplier-upload-actions-grid">
                                {visibleDocumentKinds.map(([kind, config]) => {
                                  const uploadedCount = (contract?.documents || []).filter(
                                    (doc) => doc.kind === kind,
                                  ).length
                                  return (
                                    <div className="supplier-upload-card" key={kind}>
                                      <div className="supplier-upload-card__info">
                                        <div className="supplier-upload-card__title">
                                          <strong>{config.label}</strong>
                                          <Chip
                                            size="small"
                                            label={config.required ? "Bắt buộc" : "Tùy chọn"}
                                            color={
                                              uploadedCount > 0
                                                ? "success"
                                                : config.required
                                                  ? "error"
                                                  : "default"
                                            }
                                            variant="outlined"
                                          />
                                        </div>
                                        <small>{config.hint}</small>
                                      </div>
                                      <Button
                                        component="label"
                                        variant="outlined"
                                        size="small"
                                        startIcon={<Upload size={15} />}
                                        disabled={busy || datesInvalid}
                                        className="supplier-upload-btn"
                                      >
                                        {uploadedCount > 0 ? "Tải thêm tệp" : "Tải tệp lên"}
                                        <input
                                          hidden
                                          type="file"
                                          accept="application/pdf,image/png,image/jpeg"
                                          onChange={(event) => {
                                            const file = event.target.files?.[0]
                                            event.target.value = ""
                                            upload(kind, file)
                                          }}
                                        />
                                      </Button>
                                    </div>
                                  )
                                })}
                              </div>
                            </>
                          )}

                          <div className="supplier-document-list">
                            {contract?.documents?.map((file) => (
                              <div className="supplier-document-item" key={file.id}>
                                <FileText size={20} className="supplier-document-icon" />
                                <div className="supplier-document-meta">
                                  <strong>{displayName(file.fileName)}</strong>
                                  <div className="supplier-document-tags">
                                    <Chip
                                      size="small"
                                      label={
                                        file.kind === "COMPLIANCE"
                                          ? "Hồ sơ ATTP / minh chứng miễn cấp"
                                          : documentLabels[file.kind]?.label || file.kind
                                      }
                                      variant="outlined"
                                    />
                                    <span>{Math.ceil(file.size / 1024)} KB</span>
                                    <span>·</span>
                                    <span>{dateText(file.createdAt)}</span>
                                  </div>
                                </div>
                                <div className="supplier-document-actions">
                                  <IconButton
                                    aria-label={`Tải về ${displayName(file.fileName)}`}
                                    size="small"
                                    disabled={busy}
                                    onClick={() => run(() => Service.download(file))}
                                  >
                                    <Download size={17} />
                                  </IconButton>
                                  {data.canManage && draft && (
                                    <IconButton
                                      aria-label={`Xóa ${displayName(file.fileName)}`}
                                      size="small"
                                      color="error"
                                      disabled={busy || datesInvalid}
                                      onClick={() => removeDocument(file.id)}
                                    >
                                      <Trash2 size={17} />
                                    </IconButton>
                                  )}
                                </div>
                              </div>
                            ))}
                            {!contract?.documents?.length && (
                              <p className="supplier-help" style={{ textAlign: "center", padding: "12px 0" }}>
                                Chưa có tệp tài liệu nào được đính kèm.
                              </p>
                            )}
                          </div>
                        </section>

                        {/* Section 5: Điều kiện xác nhận & Kích hoạt */}
                        {displayIssues.length > 0 && draft && (
                          <Alert severity="warning" className="supplier-issues-alert">
                            <strong>Cần bổ sung trước khi kích hoạt:</strong>
                            <ul>
                              {displayIssues.map((issue) => (
                                <li key={issue}>{issue}</li>
                              ))}
                            </ul>
                          </Alert>
                        )}
                        {displayIssues.length > 0 && !draft && (
                          <Alert severity="warning">
                            {displayIssues.join(" ")}
                          </Alert>
                        )}

                        {contract?.status === "ACTIVE" && pendingTermination && (
                          <Alert
                            severity={pendingTermination.urgent ? "error" : "warning"}
                            action={
                              <Button
                                component={Link}
                                to={ROUTER.SCHOOL_CONTRACT_TERMINATION_DETAIL.replace(
                                  ":id",
                                  pendingTermination.id,
                                )}
                              >
                                Xem chi tiết
                              </Button>
                            }
                          >
                            {pendingTermination.urgent
                              ? "Hợp đồng đang được chấm dứt khẩn, kết thúc ngay hôm nay sau khi bếp phân bổ suất ăn xong bữa cuối cùng."
                              : `Hợp đồng đang được hủy liên kết, dùng được đến hết ngày ${dayText(pendingTermination.effectiveOn)}.`}
                          </Alert>
                        )}
                        {data.canManage &&
                          contract?.status === "ACTIVE" &&
                          !pendingTermination && (
                            <div style={{ display: "flex", justifyContent: "flex-end" }}>
                              <Button
                                color="error"
                                variant="outlined"
                                disabled={busy}
                                onClick={() => setTerminating(true)}
                              >
                                Chấm dứt hợp đồng này
                              </Button>
                            </div>
                          )}
                        {contract?.status === "CLOSED" && (
                          <Alert severity="info">
                            Hợp đồng đã đóng ngày {dateText(contract.closedAt)}. Lý do:{" "}
                            {contract.closeReason}
                          </Alert>
                        )}
                      </>
                    ) : (
                      <div className="supplier-empty">
                        Trường chưa có hợp đồng với NCC này.
                        {data.canManage && (
                          <div style={{ marginTop: 12 }}>
                            <Button variant="contained" onClick={newDraft}>Tạo hợp đồng</Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {tab === 2 && (
                  <div className="supplier-timeline">
                    <Alert severity="info" sx={{ mb: 2 }}>
                      Các thao tác liên kết và hợp đồng được lưu cùng thông tin người thực hiện. Dữ liệu đơn hàng, lô hàng và tài liệu cũ vẫn được lưu giữ an toàn khi ngừng hợp tác.
                    </Alert>
                    {data.events.length ? (
                      data.events.map((item) => (
                        <article key={item.id}>
                          <strong>
                            {actionLabels[item.action] || item.action}
                          </strong>
                          <p>{displayName(item.reason)}</p>
                          <small>
                            {displayName(item.actorName)} ·{" "}
                            {new Date(item.createdAt).toLocaleString("vi-VN")}
                          </small>
                        </article>
                      ))
                    ) : (
                      <p>
                        Chưa có hoạt động nào được ghi nhận cho quan hệ này.
                      </p>
                    )}
                    <small>Hiển thị tối đa 50 hoạt động gần nhất.</small>
                  </div>
                )}
              </>
            )
          )}
        </DialogContent>
        <DialogActions className="supplier-dialog-footer">
          <div className="supplier-dialog-footer__status">
            {dirty && (
              <span className="supplier-unsaved-badge">
                <AlertCircle size={15} /> Có thay đổi chưa lưu
              </span>
            )}
            {draft && !dirty && contract?.id && (
              <span className="supplier-draft-hint">
                Hợp đồng nháp, chưa kích hoạt
              </span>
            )}
          </div>
          <div className="supplier-dialog-footer__actions">
            {busy && <CircularProgress size={20} />}
            <Button disabled={busy} onClick={closeWorkspace} variant="outlined" color="inherit">
              Đóng
            </Button>
            {data?.canManage && draft && tab === 1 && editing && (
              <>
                <Button
                  variant="outlined"
                  color="primary"
                  disabled={busy || datesInvalid}
                  onClick={save}
                >
                  {busy ? "Đang xử lý…" : "Lưu nháp"}
                </Button>
                <Tooltip
                  title={
                    datesInvalid || displayIssues.length
                      ? "Hồ sơ còn thiếu hoặc ngày chưa hợp lệ, xem danh sách cần bổ sung"
                      : ""
                  }
                >
                  <span>
                    <Button
                      variant="contained"
                      color="primary"
                      disabled={
                        busy ||
                        datesInvalid ||
                        Boolean(displayIssues.length)
                      }
                      onClick={() => setConfirmActivate(true)}
                    >
                      Kích hoạt hợp đồng
                    </Button>
                  </span>
                </Tooltip>
              </>
            )}
          </div>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(decision)}
        onClose={() => {
          if (!busy) setDecision(null)
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>{decision?.title}</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Thao tác này tác động tới việc đặt hàng mới. Không tự hủy đơn đang
            thực hiện, không xóa hợp đồng hay dữ liệu truy xuất cũ.
          </Alert>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label="Lý do"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            disabled={busy}
          />
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setDecision(null)}>
            Quay lại
          </Button>
          <Button
            variant="contained"
            disabled={busy || !reason.trim()}
            onClick={decide}
          >
            Xác nhận
          </Button>
        </DialogActions>
      </Dialog>

      <RequestTerminationDialog
        open={terminating}
        contract={contract}
        partnerName={data?.supplier?.name}
        side="SCHOOL"
        canUrgent={userStore?.user?.role === ROLES.SCHOOL_MANAGEMENT_BOARD}
        onClose={() => setTerminating(false)}
        onDone={(detail) => {
          setTerminating(false)
          notice({ msg: "Đã gửi yêu cầu chấm dứt hợp đồng", isSuccess: true })
          onChanged()
          onClose()
          navigate(
            ROUTER.SCHOOL_CONTRACT_TERMINATION_DETAIL.replace(":id", detail.id),
          )
        }}
      />

      <Dialog
        open={confirmActivate}
        onClose={() => {
          if (!busy) setConfirmActivate(false)
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {contract?.number
            ? `Kích hoạt hợp đồng ${displayName(contract.number)}`
            : "Kích hoạt hợp đồng"}
        </DialogTitle>
        <DialogContent>
          <p>Trước khi kích hoạt, xác nhận bạn đã kiểm tra:</p>
          <ul>
            <li>Bản hợp đồng đã ký đúng giữa nhà trường và NCC này.</li>
            <li>
              {basis === "exemption"
                ? "Căn cứ và minh chứng miễn cấp giấy chứng nhận ATTP."
                : "Giấy chứng nhận ATTP NCC đã đăng còn hiệu lực."}
            </li>
            <li>Danh sách nguyên liệu được đặt theo hợp đồng.</li>
          </ul>
          <p>Sau khi kích hoạt, hợp đồng không sửa được nữa.</p>
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setConfirmActivate(false)}>
            Quay lại
          </Button>
          <Button variant="contained" disabled={busy} onClick={activate}>
            Đã kiểm tra, kích hoạt
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={handlingConfirm}
        onClose={() => {
          if (!busy) setHandlingConfirm(false)
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Xác nhận đổi loại nguyên liệu</DialogTitle>
        <DialogContent>
          <ul className="supplier-handling-changes">
            {pendingHandling.map((change) => (
              <li key={change.ingredientId}>
                <strong>{displayName(change.name)}</strong>: {handlingText(change.from)} →{" "}
                {handlingText(change.to)}
              </li>
            ))}
          </ul>
          <p className="supplier-help">
            Áp dụng cho các xe giao từ nay. Không đổi được khi còn xe đã đến hoặc đang chờ duyệt
            có nguyên liệu này.
          </p>
          {handlingError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {handlingError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setHandlingConfirm(false)}>
            Quay lại
          </Button>
          <Button variant="contained" disabled={busy} onClick={confirmHandling}>
            {busy ? "Đang lưu…" : "Xác nhận đổi loại"}
          </Button>
        </DialogActions>
      </Dialog>

      <SupplierReplacementDialog
        open={replacementOpen}
        data={replacementData}
        onClose={() => setReplacementOpen(false)}
        onApplied={() => loadReplacementOpportunities()}
      />

      <Dialog
        open={Boolean(addingSourceForItem)}
        onClose={() => {
          if (!busy) setAddingSourceForItem(null)
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          Thêm nguồn cung cho {displayName(addingSourceForItem?.ingredientName)}
        </DialogTitle>
        <DialogContent dividers>
          <TextField
            select
            fullWidth
            size="small"
            label="Chọn cơ sở nguồn cung của NCC"
            value={selectedAddSourceId}
            onChange={(e) => setSelectedAddSourceId(e.target.value)}
            disabled={busy}
            sx={{ mt: 1 }}
          >
            {activeSourceFacilities
              .filter((fac) => !addingSourceForItem?.existingIds?.has(fac.id))
              .map((fac) => (
                <MenuItem key={fac.id} value={fac.id}>
                  {displayName(fac.name)}
                </MenuItem>
              ))}
          </TextField>
          {activeSourceFacilities.every((fac) =>
            addingSourceForItem?.existingIds?.has(fac.id),
          ) && (
            <Alert severity="info" sx={{ mt: 2 }}>
              Tất cả cơ sở nguồn cung đang hoạt động của NCC đã được duyệt cho nguyên liệu này.
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setAddingSourceForItem(null)}>
            Hủy
          </Button>
          <Button
            variant="contained"
            disabled={busy || !selectedAddSourceId}
            onClick={handleAddApprovedSource}
          >
            {busy ? "Đang thêm..." : "Thêm nguồn"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Có thay đổi chưa lưu</DialogTitle>
        <DialogContent>
          Tiếp tục soạn và lưu nháp để giữ thay đổi. Các thông tin đã lưu trước
          đó vẫn được giữ nguyên.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmLeave(false)}>Tiếp tục soạn</Button>
          <Button color="error" onClick={onClose}>
            Bỏ thay đổi và đóng
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

export default SupplierWorkspace