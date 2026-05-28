import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus, Trash2, GripVertical, Phone, User, MessageCircle } from 'lucide-react'
import { getMyProfile } from '@/lib/api/profile'
import { createContact, deleteContact } from '@/lib/api/contacts'
import { queryKeys } from '@/lib/queryKeys'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'

const contactSchema = z.object({
  name: z.string().min(2, 'Name required'),
  phone: z.string().min(7, 'Valid phone required'),
  relationship: z.string().optional(),
  whatsapp_opt_in: z.boolean(),
})

type ContactForm = z.infer<typeof contactSchema>

export default function Contacts() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const { data: profile, isLoading } = useQuery({
    queryKey: queryKeys.profile.me(),
    queryFn: getMyProfile,
  })

  const contacts = profile?.emergency_contacts ?? []
  const sortedContacts = [...contacts].sort((a, b) => a.notify_order - b.notify_order)

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
    defaultValues: { whatsapp_opt_in: true },
  })

  const createMutation = useMutation({
    mutationFn: (data: ContactForm) => createContact(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.profile.me() })
      toast.success('Contact added')
      setAddOpen(false)
      reset()
    },
    onError: () => toast.error('Failed to add contact'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteContact(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.profile.me() })
      toast.success('Contact removed')
      setDeleteId(null)
    },
    onError: () => toast.error('Failed to remove contact'),
  })

  const onSubmit = (data: ContactForm) => createMutation.mutate(data)

  if (isLoading) {
    return <div className="page-container space-y-3">{[1, 2, 3].map(i => <SkeletonCard key={i} />)}</div>
  }

  return (
    <div className="page-container max-w-2xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-surface-900 dark:text-surface-100">{t('contacts.title')}</h2>
          <p className="text-sm text-surface-400 mt-0.5">{contacts.length} contact{contacts.length !== 1 ? 's' : ''} • {t('contacts.drag_reorder')}</p>
        </div>
        <Button icon={<Plus size={14} />} size="sm" onClick={() => { reset(); setAddOpen(true) }}>
          {t('contacts.add')}
        </Button>
      </div>

      {sortedContacts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Phone size={32} />}
            title={t('contacts.no_contacts')}
            description={t('contacts.no_contacts_desc')}
            action={{ label: t('contacts.add'), onClick: () => setAddOpen(true), icon: <Plus size={14} /> }}
          />
        </Card>
      ) : (
        <div className="space-y-2">
          {sortedContacts.map((contact, index) => (
            <Card key={contact.id} className="flex items-center gap-3">
              <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary-600/20 border border-primary-600/40 flex items-center justify-center">
                <span className="text-primary-400 text-xs font-bold">{index + 1}</span>
              </div>
              <GripVertical size={16} className="text-surface-400 flex-shrink-0 cursor-grab" aria-label="Drag to reorder" />
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-accent-600 to-accent-800 flex items-center justify-center flex-shrink-0">
                <User size={16} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-surface-900 dark:text-surface-100 truncate">{contact.name}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="text-xs text-surface-400 font-mono">{contact.phone}</p>
                  {contact.relationship && (
                    <span className="text-xs text-surface-500">• {contact.relationship}</span>
                  )}
                  {contact.whatsapp_opt_in && (
                    <MessageCircle size={11} className="text-green-500" aria-label="WhatsApp enabled" />
                  )}
                </div>
              </div>
              <button
                onClick={() => setDeleteId(contact.id)}
                className="p-1.5 rounded-lg hover:bg-severity-critical/10 text-surface-400 hover:text-severity-critical transition-colors flex-shrink-0"
                aria-label={`Delete ${contact.name}`}
              >
                <Trash2 size={14} />
              </button>
            </Card>
          ))}
        </div>
      )}

      <div className="bg-accent-950/30 border border-accent-900/50 rounded-xl p-4">
        <p className="text-xs text-accent-300">
          <strong>Priority order:</strong> Contacts are notified in order 1→2→3 when an emergency is triggered.
          WhatsApp-enabled contacts receive immediate push notifications.
        </p>
      </div>

      {/* Add modal */}
      <Modal
        open={addOpen}
        onClose={() => { setAddOpen(false); reset() }}
        title={t('contacts.add')}
        size="sm"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label={t('contacts.name')}
            error={errors.name?.message}
            {...register('name')}
            leftIcon={<User size={14} />}
          />
          <Input
            label={t('contacts.phone')}
            type="tel"
            error={errors.phone?.message}
            {...register('phone')}
            leftIcon={<Phone size={14} />}
            helperText="Include country code e.g. +91 9876543210"
          />
          <Input
            label={`${t('contacts.relationship')} (${t('common.optional')})`}
            {...register('relationship')}
            placeholder="e.g. Spouse, Parent, Friend"
          />
          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-medium text-surface-700 dark:text-surface-300">WhatsApp Notifications</p>
              <p className="text-xs text-surface-400">Receive alerts on WhatsApp</p>
            </div>
            <input type="checkbox" {...register('whatsapp_opt_in')} className="w-4 h-4 accent-primary-600" />
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" fullWidth onClick={() => { setAddOpen(false); reset() }}>Cancel</Button>
            <Button type="submit" fullWidth loading={createMutation.isPending}>Add Contact</Button>
          </div>
        </form>
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Remove Contact?"
        description="This contact will no longer receive emergency notifications."
        size="sm"
      >
        <div className="flex gap-3 pt-2">
          <Button variant="outline" fullWidth onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button
            variant="danger"
            fullWidth
            loading={deleteMutation.isPending}
            onClick={() => deleteId && deleteMutation.mutate(deleteId)}
          >
            Remove
          </Button>
        </div>
      </Modal>
    </div>
  )
}
