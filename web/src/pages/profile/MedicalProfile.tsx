import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, X, AlertTriangle, Shield } from 'lucide-react'
import { toast } from 'sonner'
import { getMyProfile, updateMedicalProfile, type MedicalProfile as MedicalProfileType } from '@/lib/api/profile'
import { queryKeys } from '@/lib/queryKeys'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { SkeletonCard } from '@/components/ui/Skeleton'

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

function TagInput({
  label,
  values,
  onChange,
  placeholder,
}: {
  label: string
  values: string[]
  onChange: (v: string[]) => void
  placeholder?: string
}) {
  const [input, setInput] = useState('')
  const add = () => {
    const v = input.trim()
    if (v && !values.includes(v)) {
      onChange([...values, v])
      setInput('')
    }
  }
  return (
    <div>
      <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-2">{label}</label>
      <div className="flex flex-wrap gap-2 mb-2">
        {values.map((v) => (
          <span
            key={v}
            className="flex items-center gap-1 bg-primary-950/40 border border-primary-800/50 text-primary-300 text-xs px-2.5 py-1 rounded-full"
          >
            {v}
            <button
              onClick={() => onChange(values.filter((x) => x !== v))}
              className="hover:text-primary-100"
            >
              <X size={10} />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          placeholder={placeholder}
          className="input-base flex-1 text-sm"
        />
        <Button size="sm" variant="secondary" onClick={add} icon={<Plus size={14} />}>
          Add
        </Button>
      </div>
    </div>
  )
}

export default function MedicalProfile() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [form, setForm] = useState<MedicalProfileType>({})

  const { data: profile, isLoading } = useQuery({
    queryKey: queryKeys.profile.me(),
    queryFn: getMyProfile,
  })

  useEffect(() => {
    if (profile?.medical) setForm(profile.medical)
  }, [profile])

  const mutation = useMutation({
    mutationFn: updateMedicalProfile,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.profile.me() })
      toast.success('Medical profile saved')
    },
    onError: () => toast.error('Failed to save'),
  })

  const set =
    <K extends keyof MedicalProfileType>(key: K) =>
    (value: MedicalProfileType[K]) =>
      setForm((prev) => ({ ...prev, [key]: value }))

  if (isLoading) {
    return (
      <div className="page-container max-w-2xl">
        <SkeletonCard lines={6} />
      </div>
    )
  }

  return (
    <div className="page-container max-w-2xl space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-lg bg-primary-600/20 border border-primary-600/40 flex items-center justify-center">
          <span className="text-2xl">❤️</span>
        </div>
        <div>
          <h2 className="font-semibold text-surface-900 dark:text-surface-100">
            {t('profile.medical.title')}
          </h2>
          <p className="text-xs text-surface-400">{t('profile.medical.privacy_note')}</p>
        </div>
      </div>

      {/* Blood group + organ donor */}
      <Card>
        <CardHeader><CardTitle>Basic Medical Info</CardTitle></CardHeader>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-2">
              {t('profile.medical.blood_group')}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {BLOOD_GROUPS.map((bg) => (
                <button
                  key={bg}
                  onClick={() => set('blood_group')(bg)}
                  className={`py-2.5 rounded-lg text-sm font-bold border-2 transition-all ${
                    form.blood_group === bg
                      ? 'bg-primary-600 border-primary-600 text-white shadow-glow-red'
                      : 'border-surface-200 dark:border-surface-700 text-surface-600 dark:text-surface-400 hover:border-primary-400'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between py-3 border-t border-[var(--border-color)]">
            <div>
              <p className="text-sm font-medium text-surface-900 dark:text-surface-100">
                {t('profile.medical.organ_donor')}
              </p>
              <p className="text-xs text-surface-400">Shown to responders via QR</p>
            </div>
            <button
              onClick={() => set('organ_donor')(!form.organ_donor)}
              className={`relative w-12 h-6 rounded-full transition-all ${
                form.organ_donor ? 'bg-severity-resolved' : 'bg-surface-300 dark:bg-surface-700'
              }`}
              role="switch"
              aria-checked={form.organ_donor}
            >
              <span
                className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all ${
                  form.organ_donor ? 'left-7' : 'left-1'
                }`}
              />
            </button>
          </div>
        </div>
      </Card>

      {/* Critical alerts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-severity-high" /> Critical Alerts
          </CardTitle>
        </CardHeader>
        <div className="space-y-4">
          <TagInput
            label={t('profile.medical.allergies')}
            values={form.allergies ?? []}
            onChange={set('allergies')}
            placeholder={t('profile.medical.add_allergy')}
          />
          <TagInput
            label={t('profile.medical.conditions')}
            values={form.conditions ?? []}
            onChange={set('conditions')}
            placeholder={t('profile.medical.add_condition')}
          />
          <TagInput
            label={t('profile.medical.medications')}
            values={form.medications ?? []}
            onChange={(v) => setForm((p) => ({ ...p, medications: v }))}
            placeholder="e.g., Metformin 500mg"
          />
        </div>
      </Card>

      {/* Insurance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield size={16} className="text-accent-500" /> Insurance
          </CardTitle>
        </CardHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('profile.medical.insurance_co')}
              value={form.insurance_co ?? ''}
              onChange={(e) => set('insurance_co')(e.target.value)}
              placeholder="e.g., Star Health"
            />
            <Input
              label={t('profile.medical.insurance_no')}
              value={form.insurance_no ?? ''}
              onChange={(e) => set('insurance_no')(e.target.value)}
              placeholder="Policy number"
            />
          </div>
          <Input
            label={t('profile.medical.health_id')}
            value={form.health_id ?? ''}
            onChange={(e) => set('health_id')(e.target.value)}
            placeholder="ABDM Health ID"
          />
        </div>
      </Card>

      <Button fullWidth size="lg" loading={mutation.isPending} onClick={() => mutation.mutate(form)}>
        {t('profile.medical.save')}
      </Button>
    </div>
  )
}
