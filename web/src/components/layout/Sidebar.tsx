import { NavLink, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  LayoutDashboard, AlertTriangle, User, Phone, Car,
  FileText, BarChart2, Settings, LogOut, Truck,
  Activity, Shield, ChevronLeft, ChevronRight, X
} from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { toast } from 'sonner'

interface NavItem {
  to: string
  icon: React.ReactNode
  label: string
  roles?: Array<'DRIVER' | 'FLEET_MANAGER'>
}

const driverNav: NavItem[] = [
  { to: '/dashboard',       icon: <LayoutDashboard size={18} />, label: 'nav.dashboard' },
  { to: '/incidents',       icon: <AlertTriangle size={18} />,   label: 'nav.incidents' },
  { to: '/profile',         icon: <User size={18} />,            label: 'nav.profile' },
  { to: '/contacts',        icon: <Phone size={18} />,           label: 'nav.contacts' },
  { to: '/vehicles',        icon: <Car size={18} />,             label: 'nav.vehicles' },
  { to: '/reports',         icon: <FileText size={18} />,        label: 'nav.reports' },
  { to: '/analytics',       icon: <BarChart2 size={18} />,       label: 'nav.analytics' },
  { to: '/settings',        icon: <Settings size={18} />,        label: 'nav.settings' },
]

const fleetNav: NavItem[] = [
  { to: '/fleet/dashboard', icon: <Truck size={18} />,     label: 'nav.fleet_dashboard', roles: ['FLEET_MANAGER'] },
  { to: '/fleet/incidents', icon: <Activity size={18} />,  label: 'nav.fleet_incidents', roles: ['FLEET_MANAGER'] },
  { to: '/fleet/analytics', icon: <Shield size={18} />,    label: 'nav.fleet_analytics', roles: ['FLEET_MANAGER'] },
]

export function Sidebar() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, clearAuth } = useAuthStore()
  const { sidebarOpen, setSidebarOpen, isMobile, toggleSidebar } = useUIStore()

  const handleLogout = () => {
    clearAuth()
    navigate('/login')
    toast.success('Signed out successfully')
  }

  const isFleetManager = user?.role === 'FLEET_MANAGER'

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo + collapse button */}
      <div className="flex items-center justify-between p-4 border-b border-[var(--border-color)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary-600 flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-sm">RS</span>
          </div>
          {sidebarOpen && (
            <div>
              <p className="font-display font-bold text-sm text-surface-900 dark:text-surface-50">RoadSOS</p>
              <p className="text-[10px] text-surface-400 leading-none">Emergency Platform</p>
            </div>
          )}
        </div>
        {!isMobile && (
          <button
            onClick={toggleSidebar}
            className="p-1.5 rounded-md hover:bg-surface-100 dark:hover:bg-surface-800 text-surface-400 transition-colors"
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {sidebarOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>
        )}
        {isMobile && (
          <button onClick={() => setSidebarOpen(false)} className="p-1.5 rounded-md hover:bg-surface-100 dark:hover:bg-surface-800">
            <X size={16} />
          </button>
        )}
      </div>

      {/* User info */}
      {sidebarOpen && user && (
        <div className="px-4 py-3 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center flex-shrink-0">
              <span className="text-white text-sm font-bold">
                {(user.name ?? 'U').charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-surface-900 dark:text-surface-100 truncate">{user.name ?? 'Driver'}</p>
              <p className="text-xs text-surface-400 truncate">{user.role === 'FLEET_MANAGER' ? 'Fleet Manager' : 'Driver'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto scrollbar-hide py-3 px-2 space-y-0.5">
        {/* Driver nav */}
        {driverNav.map((item) => (
          <SidebarNavItem key={item.to} item={item} sidebarOpen={sidebarOpen} />
        ))}

        {/* Fleet nav — FLEET_MANAGER only */}
        {isFleetManager && (
          <>
            {sidebarOpen && (
              <p className="text-[10px] font-semibold uppercase tracking-wider text-surface-400 px-3 pt-4 pb-1">
                Fleet Management
              </p>
            )}
            {!sidebarOpen && <div className="my-2 border-t border-[var(--border-color)]" />}
            {fleetNav.map((item) => (
              <SidebarNavItem key={item.to} item={item} sidebarOpen={sidebarOpen} />
            ))}
          </>
        )}
      </nav>

      {/* Logout */}
      <div className="p-2 border-t border-[var(--border-color)]">
        <button
          onClick={handleLogout}
          className={cn(
            'nav-item w-full',
            !sidebarOpen && 'justify-center px-0',
          )}
          aria-label="Sign out"
        >
          <LogOut size={18} className="flex-shrink-0" />
          {sidebarOpen && <span>{t('nav.logout')}</span>}
        </button>
      </div>
    </div>
  )

  // Desktop: fixed sidebar
  if (!isMobile) {
    return (
      <aside
        className={cn(
          'fixed left-0 top-0 h-full z-30 bg-[var(--bg-card)] border-r border-[var(--border-color)]',
          'transition-all duration-300 ease-in-out flex flex-col',
          sidebarOpen ? 'w-[var(--sidebar-width)]' : 'w-16',
        )}
      >
        {sidebarContent}
      </aside>
    )
  }

  // Mobile: slide-over
  return (
    <aside
      className={cn(
        'fixed left-0 top-0 h-full z-30 w-[var(--sidebar-width)] bg-[var(--bg-card)] border-r border-[var(--border-color)]',
        'transition-transform duration-300 ease-in-out',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full',
      )}
    >
      {sidebarContent}
    </aside>
  )
}

function SidebarNavItem({ item, sidebarOpen }: { item: NavItem; sidebarOpen: boolean }) {
  const { t } = useTranslation()
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        cn('nav-item', isActive && 'active', !sidebarOpen && 'justify-center px-0')
      }
      title={!sidebarOpen ? t(item.label) : undefined}
      aria-label={t(item.label)}
    >
      <span className="flex-shrink-0">{item.icon}</span>
      {sidebarOpen && <span className="truncate">{t(item.label)}</span>}
    </NavLink>
  )
}
