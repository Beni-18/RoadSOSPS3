import { useTranslation } from 'react-i18next'
import { useUIStore } from '@/stores/uiStore'
import { useAuthStore } from '@/stores/authStore'
import { Menu, Sun, Moon, Monitor, Bell, Globe } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { useNavigate, useLocation } from 'react-router-dom'

const PAGE_TITLES: Record<string, string> = {
  '/dashboard':         'Dashboard',
  '/incidents':         'Incidents',
  '/profile':           'Profile',
  '/profile/medical':   'Medical Profile',
  '/contacts':          'Emergency Contacts',
  '/vehicles':          'Vehicles & QR Codes',
  '/reports':           'Reports',
  '/analytics':         'Safety Analytics',
  '/settings':          'Settings',
  '/fleet/dashboard':   'Fleet Dashboard',
  '/fleet/incidents':   'Fleet Incidents',
  '/fleet/analytics':   'Fleet Analytics',
}

export function TopBar() {
  const { i18n } = useTranslation()
  const { toggleSidebar, theme, setTheme, locale, setLocale } = useUIStore()
  const { user } = useAuthStore()
  const location = useLocation()
  const navigate = useNavigate()

  const pageTitle = PAGE_TITLES[location.pathname] ?? 'RoadSOS'

  const cycleTheme = () => {
    const themes = ['light', 'dark', 'system'] as const
    const idx = themes.indexOf(theme)
    const next = themes[(idx + 1) % themes.length]
    setTheme(next)
  }

  const cycleLocale = () => {
    const locales = ['en', 'hi', 'ta'] as const
    const idx = locales.indexOf(locale)
    const next = locales[(idx + 1) % locales.length]
    setLocale(next)
    i18n.changeLanguage(next)
    localStorage.setItem('roadsos-locale', next)
  }

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor

  return (
    <header
      className="sticky top-0 z-20 h-[var(--topbar-height)] bg-[var(--bg-card)]/80 backdrop-blur-md border-b border-[var(--border-color)] flex items-center px-4 gap-3"
      role="banner"
    >
      {/* Hamburger */}
      <button
        onClick={toggleSidebar}
        className="p-2 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors text-surface-500 dark:text-surface-400"
        aria-label="Toggle sidebar"
      >
        <Menu size={20} />
      </button>

      {/* Page title */}
      <h1 className="font-display font-semibold text-base text-surface-900 dark:text-surface-100 flex-1 truncate">
        {pageTitle}
      </h1>

      {/* Right controls */}
      <div className="flex items-center gap-1">
        {/* Locale toggle */}
        <button
          onClick={cycleLocale}
          className="p-2 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors text-surface-500 dark:text-surface-400"
          aria-label="Change language"
          title={`Language: ${locale.toUpperCase()}`}
        >
          <Globe size={18} />
        </button>

        {/* Theme toggle */}
        <button
          onClick={cycleTheme}
          className="p-2 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors text-surface-500 dark:text-surface-400"
          aria-label={`Theme: ${theme}`}
          title={`Theme: ${theme}`}
        >
          <ThemeIcon size={18} />
        </button>

        {/* Notifications (placeholder) */}
        <button
          className="p-2 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors text-surface-500 dark:text-surface-400 relative"
          aria-label="Notifications"
        >
          <Bell size={18} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary-600 border-2 border-[var(--bg-card)]" />
        </button>

        {/* Avatar */}
        <button
          onClick={() => navigate('/profile')}
          className={cn(
            'w-9 h-9 rounded-full bg-gradient-to-br from-primary-500 to-primary-700',
            'flex items-center justify-center ml-1 cursor-pointer hover:ring-2 hover:ring-primary-400 transition-all',
          )}
          aria-label="Go to profile"
        >
          <span className="text-white text-sm font-bold">
            {(user?.name ?? 'U').charAt(0).toUpperCase()}
          </span>
        </button>
      </div>
    </header>
  )
}
