import { Outlet } from 'react-router-dom'
import { useEffect } from 'react'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { useUIStore } from '@/stores/uiStore'

export function AppShell() {
  const { sidebarOpen, setIsMobile, isMobile } = useUIStore()

  // Detect mobile
  useEffect(() => {
    const mql = window.matchMedia('(max-width: 768px)')
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    setIsMobile(mql.matches)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [setIsMobile])

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg-primary)]">
      {/* Sidebar */}
      <Sidebar />

      {/* Mobile sidebar overlay */}
      {isMobile && sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/60 backdrop-blur-sm"
          onClick={() => useUIStore.getState().setSidebarOpen(false)}
          aria-hidden
        />
      )}

      {/* Main content area */}
      <div
        className="flex flex-col flex-1 overflow-hidden transition-all duration-300"
        style={{ marginLeft: !isMobile && sidebarOpen ? 'var(--sidebar-width)' : 0 }}
      >
        <TopBar />
        <main
          id="main-content"
          className="flex-1 overflow-y-auto animate-fade-in"
          role="main"
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}
