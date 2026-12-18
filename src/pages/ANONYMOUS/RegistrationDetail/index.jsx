import React, { useContext } from "react"
import { Navigate } from "react-router-dom"
import { StoreContext } from "src/contexts"
import { canAccessRegistration, getAuthRedirect } from "src/lib/utils"
import ROUTER from "src/router/ROUTER"
import RegistrationDetailView from "./component/RegistrationDetailView"

export default function RegistrationDetailPage() {
  const { loginStore, userStore } = useContext(StoreContext)
  const user = userStore.user
  if (!loginStore.isLoginContext) return <Navigate to={ROUTER.LOGIN} replace />
  if (!canAccessRegistration(user) || user.registrationRequest?.status === "APPROVED") return <Navigate to={getAuthRedirect(user)} replace />
  if (!user.registrationRequest) return <Navigate to={ROUTER.REGISTRATION_PROFILE} replace />
  return <RegistrationDetailView user={user} onUpdate={userStore.setUser} />
}
