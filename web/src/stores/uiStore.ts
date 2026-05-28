import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

type Theme = 'light' | 'dark' | 'system'
type Locale = 'en' | 'hi' | 'ta'

interface UIState {
  sidebarOpen: boolean
  theme: Theme
  locale: Locale
  isMobile: boolean

  // Actions
  setSidebarOpen: (open: boolean) => void
  toggleSidebar: () => void
  setTheme: (theme: Theme) => void
  setLocale: (locale: Locale) => void
  setIsMobile: (isMobile: boolean) => void
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      theme: 'dark',
      locale: 'en',
      isMobile: false,

      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setTheme: (theme) => {
        set({ theme })
        applyTheme(theme)
      },
      setLocale: (locale) => set({ locale }),
      setIsMobile: (isMobile) => set({ isMobile }),
    }),
    {
      name: 'roadsos-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ theme: state.theme, locale: state.locale }),
      onRehydrateStorage: () => (state) => {
        if (state) applyTheme(state.theme)
      },
    }
  )
)

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  if (theme === 'system') {
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    root.classList.toggle('dark', systemDark)
  } else {
    root.classList.toggle('dark', theme === 'dark')
  }
}

// Initialize theme on load
if (typeof window !== 'undefined') {
  const stored = localStorage.getItem('roadsos-ui')
  const theme: Theme = stored ? JSON.parse(stored)?.state?.theme ?? 'dark' : 'dark'
  applyTheme(theme)
}
