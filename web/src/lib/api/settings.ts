import apiClient from './client'

export interface UserSettings {
  auto_detect: boolean
  sensitivity: 'low' | 'medium' | 'high'
  auto_dial_108: boolean
  countdown_seconds: number
  voice_language: string
  telemetry_opt_in: boolean
  lock_screen_widget: boolean
  theme: 'light' | 'dark' | 'system'
  locale: string
}

const MOCK_SETTINGS: UserSettings = {
  auto_detect: true,
  sensitivity: 'medium',
  auto_dial_108: false,
  countdown_seconds: 15,
  voice_language: 'auto',
  telemetry_opt_in: false,
  lock_screen_widget: true,
  theme: 'system',
  locale: 'en',
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true'

export async function getSettings(): Promise<UserSettings> {
  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 300))
    const stored = localStorage.getItem('roadsos_settings')
    return stored ? JSON.parse(stored) : MOCK_SETTINGS
  }
  const res = await apiClient.get<UserSettings>('/profile/settings')
  return res.data
}

export async function updateSettings(data: Partial<UserSettings>): Promise<{ updated: boolean }> {
  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 300))
    const current = await getSettings()
    localStorage.setItem('roadsos_settings', JSON.stringify({ ...current, ...data }))
    return { updated: true }
  }
  const res = await apiClient.put<{ updated: boolean }>('/profile/settings', data)
  return res.data
}
