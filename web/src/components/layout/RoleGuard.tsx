import { Navigate, Outlet } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuthStore, type UserRole } from '@/stores/authStore'
import { useEffect, useState } from 'react'

interface RoleGuardProps {
  requiredRole?: UserRole
}

export function RoleGuard({ requiredRole }: RoleGuardProps) {
  const { isAuthenticated, user } = useAuthStore()

  // Not authenticated → /login
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />
  }

  // Role check (FLEET_MANAGER can access all, DRIVER cannot access fleet pages)
  if (requiredRole && user.role !== requiredRole) {
    return (
      <RedirectWithToast
        to="/dashboard"
        message="You don't have permission to access that page."
      />
    )
  }

  return <Outlet />
}

function RedirectWithToast({ to, message }: { to: string; message: string }) {
  useEffect(() => {
    toast.error(message)
  }, [message])
  // Small delay to allow toast to render before navigation unmounts this component
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 50)
    return () => clearTimeout(timer)
  }, [])
  if (!ready) return null
  return <Navigate to={to} replace />
}
