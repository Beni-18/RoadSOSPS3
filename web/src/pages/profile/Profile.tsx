import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { User, Phone, Globe, Calendar, Trash2, ChevronRight, Heart, Shield } from 'lucide-react'
import { toast } from 'sonner'
import { getMyProfile, updateProfile, deleteAccount } from '@/lib/api/profile'
import { queryKeys } from '@/lib/queryKeys'
import { Card, CardHeader, CardTitle, CardBody } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useAuthStore } from '@/stores/authStore'
import { formatDate } from '@/lib/utils/format'

export default function Profile() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { clearAuth } = useAuthStore()
  const [name, setName] = useState('')
  const [deleteInput, setDeleteInput] = useState('')
  const [showDeleteModal, setShowDeleteModal] = useState(false)

  const { data: profile, isLoading } = useQuery({
    queryKey: queryKeys.profile.me(),
    queryFn: getMyProfile,
  })

  useEffect(() => {
    if (profile?.name) setName(profile.name)
  }, [profile])

  const updateMutation = useMutation({
    mutationFn: (data: { name: string }) => updateProfile(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.profile.me() })
      toast.success('Profile updated')
    },
    onError: () => toast.error('Failed to update profile'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => {
      clearAuth()
      navigate('/login')
      toast.success('Account deleted')
    },
    onError: () => toast.error('Failed to delete account'),
  })

  if (isLoading) {
    return (
      <div className="page-container max-w-2xl space-y-4">
        {[1, 2, 3].map((i) => <SkeletonCard key={i} />)}
      </div>
    )
  }

  return (
    <div className="page-container max-w-2xl space-y-6">
      {/* Avatar + basic info */}
      <Card>
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center flex-shrink-0">
            <span className="text-white text-2xl font-bold">
              {(profile?.name ?? 'U').charAt(0).toUpperCase()}
            </span>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100">
              {profile?.name ?? 'Driver'}
            </h2>
            <p className="text-sm text-surface-400">{profile?.phone}</p>
            <span className="text-xs text-severity-resolved">✓ Phone Verified</span>
          </div>
        </div>

        <div className="space-y-4">
          <Input
            label={t('profile.name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            leftIcon={<User size={16} />}
          />
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="bg-surface-50 dark:bg-surface-800 rounded-lg p-3">
              <p className="text-surface-400 text-xs mb-1 flex items-center gap-1">
                <Globe size={12} /> Country
              </p>
              <p className="font-medium text-surface-900 dark:text-surface-100">
                {profile?.country_code ?? 'IN'}
              </p>
            </div>
            <div className="bg-surface-50 dark:bg-surface-800 rounded-lg p-3">
              <p className="text-surface-400 text-xs mb-1 flex items-center gap-1">
                <Calendar size={12} /> Member Since
              </p>
              <p className="font-medium text-surface-900 dark:text-surface-100">
                {formatDate(profile?.created_at)}
              </p>
            </div>
          </div>
          <Button
            loading={updateMutation.isPending}
            onClick={() => updateMutation.mutate({ name })}
            fullWidth
          >
            {t('profile.save_profile')}
          </Button>
        </div>
      </Card>

      {/* Quick links */}
      <Card padding="none">
        {[
          { icon: <Heart size={18} className="text-severity-critical" />, label: 'Medical Profile', to: '/profile/medical' },
          { icon: <Phone size={18} className="text-accent-500" />, label: 'Emergency Contacts', to: '/contacts' },
          { icon: <Shield size={18} className="text-severity-resolved" />, label: 'Vehicles & QR Codes', to: '/vehicles' },
        ].map((item) => (
          <button
            key={item.to}
            onClick={() => navigate(item.to)}
            className="w-full flex items-center gap-3 px-5 py-4 hover:bg-surface-50 dark:hover:bg-surface-800 transition-colors border-b last:border-0 border-[var(--border-color)]"
          >
            {item.icon}
            <span className="flex-1 text-sm font-medium text-surface-900 dark:text-surface-100 text-left">
              {item.label}
            </span>
            <ChevronRight size={16} className="text-surface-400" />
          </button>
        ))}
      </Card>

      {/* Danger zone */}
      <Card className="border-severity-critical/20">
        <CardHeader>
          <CardTitle className="text-severity-critical">Danger Zone</CardTitle>
        </CardHeader>
        <CardBody>
          <p className="text-sm text-surface-400 mb-4">{t('profile.delete_warning')}</p>
          <Button
            variant="danger"
            size="sm"
            icon={<Trash2 size={14} />}
            onClick={() => setShowDeleteModal(true)}
          >
            {t('profile.delete_account')}
          </Button>
        </CardBody>
      </Card>

      <Modal
        open={showDeleteModal}
        onClose={() => { setShowDeleteModal(false); setDeleteInput('') }}
        title="Delete Account"
        description="This action is irreversible. All your data will be permanently deleted."
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label='Type "DELETE" to confirm'
            value={deleteInput}
            onChange={(e) => setDeleteInput(e.target.value)}
            placeholder="DELETE"
          />
          <div className="flex gap-3">
            <Button variant="outline" fullWidth onClick={() => setShowDeleteModal(false)}>Cancel</Button>
            <Button
              variant="danger"
              fullWidth
              disabled={deleteInput !== 'DELETE'}
              loading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              Delete Forever
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
