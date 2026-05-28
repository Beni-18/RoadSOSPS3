import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getSettings, updateSettings, type UserSettings } from '@/lib/api/settings'
import { useUIStore, applyTheme } from '@/stores/uiStore'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { SkeletonCard } from '@/components/ui/Skeleton'

function Toggle({
  checked,
  onChange,
  label,
  description,
  warning,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  description?: string
  warning?: string
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-4 border-b last:border-0 border-[var(--border-color)]">
      <div className="flex-1">
        <p className="text-sm font-medium text-surface-900 dark:text-surface-100">{label}</p>
        {description && <p className="text-xs text-surface-400 mt-0.5">{description}</p>}
        {warning && checked && (
          <p className="text-xs text-severity-high mt-1">⚠️ {warning}</p>
        )}
      </div>
      <button
        onClick={() => onChange(!checked)}
        role="switch"
        aria-checked={checked}
        className={`relative flex-shrink-0 w-12 h-6 rounded-full transition-all ${
          checked ? 'bg-primary-600' : 'bg-surface-300 dark:bg-surface-700'
        }`}
      >
        <span
          className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all ${
            checked ? 'left-7' : 'left-1'
          }`}
        />
      </button>
    </div>
  )
}

export default function Settings() {
  const { t } = useTranslation()
  const { setTheme } = useUIStore()
  const [form, setForm] = useState<UserSettings>({
    auto_detect: true,
    sensitivity: 'medium',
    auto_dial_108: false,
    countdown_seconds: 15,
    voice_language: 'auto',
    telemetry_opt_in: false,
    lock_screen_widget: true,
    theme: 'dark',
    locale: 'en',
  })

  const { isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: getSettings,
    onSuccess: (data: UserSettings) => setForm(data),
  } as Parameters<typeof useQuery>[0])

  const mutation = useMutation({
    mutationFn: updateSettings,
    onSuccess: () => toast.success(t('common.success')),
    onError: () => toast.error(t('common.error')),
  })

  const set = <K extends keyof UserSettings>(k: K, v: UserSettings[K]) =>
    setForm((p) => ({ ...p, [k]: v }))

  if (isLoading) {
    return (
      <div className="page-container max-w-2xl">
        <SkeletonCard lines={5} />
      </div>
    )
  }

  return (
    <div className="page-container max-w-2xl space-y-6">
      {/* Crash Detection */}
      <Card>
        <CardHeader><CardTitle>🚨 {t('settings.crash_detection')}</CardTitle></CardHeader>
        <Toggle
          label={t('settings.auto_detect')}
          description="Uses AI to detect crashes from phone sensors"
          checked={form.auto_detect}
          onChange={(v) => set('auto_detect', v)}
        />
        <div className="py-3">
          <Select
            label={t('settings.sensitivity')}
            value={form.sensitivity}
            onChange={(e) => set('sensitivity', e.target.value as UserSettings['sensitivity'])}
            options={[
              { value: 'low', label: t('settings.sensitivity_low') },
              { value: 'medium', label: t('settings.sensitivity_medium') },
              { value: 'high', label: t('settings.sensitivity_high') },
            ]}
          />
        </div>
      </Card>

      {/* Emergency Response */}
      <Card>
        <CardHeader><CardTitle>📡 {t('settings.emergency')}</CardTitle></CardHeader>
        <Toggle
          label={t('settings.auto_dial')}
          warning={t('settings.auto_dial_warning')}
          checked={form.auto_dial_108}
          onChange={(v) => set('auto_dial_108', v)}
        />
        <div className="py-3">
          <Select
            label={t('settings.countdown')}
            value={String(form.countdown_seconds)}
            onChange={(e) => set('countdown_seconds', Number(e.target.value))}
            options={[10, 15, 20, 30].map((n) => ({
              value: String(n),
              label: `${n} seconds`,
            }))}
          />
        </div>
      </Card>

      {/* Privacy */}
      <Card>
        <CardHeader><CardTitle>🔒 {t('settings.privacy')}</CardTitle></CardHeader>
        <Toggle
          label={t('settings.telemetry')}
          description={t('settings.telemetry_desc')}
          checked={form.telemetry_opt_in}
          onChange={(v) => set('telemetry_opt_in', v)}
        />
        <Toggle
          label={t('settings.lock_screen')}
          description={t('settings.lock_screen_desc')}
          checked={form.lock_screen_widget}
          onChange={(v) => set('lock_screen_widget', v)}
        />
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader><CardTitle>🎨 {t('settings.appearance')}</CardTitle></CardHeader>
        <div className="space-y-4 py-2">
          <div>
            <p className="text-sm font-medium text-surface-700 dark:text-surface-300 mb-2">
              {t('settings.theme')}
            </p>
            <div className="flex gap-2">
              {(['light', 'dark', 'system'] as const).map((th) => (
                <button
                  key={th}
                  onClick={() => {
                    set('theme', th)
                    setTheme(th)
                    applyTheme(th)
                  }}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-medium capitalize border-2 transition-all ${
                    form.theme === th
                      ? 'border-primary-600 bg-primary-600/10 text-primary-400'
                      : 'border-surface-200 dark:border-surface-700 text-surface-500'
                  }`}
                >
                  {th === 'light' ? '☀️' : th === 'dark' ? '🌙' : '💻'} {th}
                </button>
              ))}
            </div>
          </div>
          <Select
            label={t('settings.locale')}
            value={form.locale}
            onChange={(e) => set('locale', e.target.value as UserSettings['locale'])}
            options={[
              { value: 'en', label: '🇬🇧 English' },
              { value: 'hi', label: '🇮🇳 हिंदी' },
              { value: 'ta', label: '🇮🇳 தமிழ்' },
            ]}
          />
        </div>
      </Card>

      <Button fullWidth size="lg" loading={mutation.isPending} onClick={() => mutation.mutate(form)}>
        {t('settings.save')}
      </Button>
    </div>
  )
}
