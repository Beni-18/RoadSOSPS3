import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus, Car, QrCode, Trash2, Download, ExternalLink } from 'lucide-react'
import { getMyProfile } from '@/lib/api/profile'
import { createVehicle, deleteVehicle, getVehicleQR } from '@/lib/api/vehicles'
import type { Vehicle } from '@/lib/api/profile'
import { queryKeys } from '@/lib/queryKeys'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatDate } from '@/lib/utils/format'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'

const vehicleSchema = z.object({
  type: z.enum(['two_wheeler', 'car', 'truck', 'bus']),
  make: z.string().optional(),
  model: z.string().optional(),
  color: z.string().optional(),
  registration: z.string().optional(),
})

type VehicleForm = z.infer<typeof vehicleSchema>

const VEHICLE_TYPE_ICONS: Record<string, string> = {
  two_wheeler: '🏍️',
  car: '🚗',
  truck: '🚛',
  bus: '🚌',
}

export default function Vehicles() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)
  const [qrVehicle, setQrVehicle] = useState<Vehicle | null>(null)
  const [qrData, setQrData] = useState<{ qr_svg: string; qr_url: string } | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [loadingQR, setLoadingQR] = useState(false)

  const { data: profile, isLoading } = useQuery({
    queryKey: queryKeys.profile.me(),
    queryFn: getMyProfile,
  })

  const vehicles = profile?.vehicles ?? []

  const { register, handleSubmit, reset } = useForm<VehicleForm>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: { type: 'car' },
  })

  const createMutation = useMutation({
    mutationFn: createVehicle,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.profile.me() })
      toast.success('Vehicle added')
      setAddOpen(false)
      reset()
    },
    onError: () => toast.error('Failed to add vehicle'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteVehicle(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.profile.me() })
      toast.success('Vehicle removed')
      setDeleteId(null)
    },
  })

  const handleViewQR = async (vehicle: Vehicle) => {
    setQrVehicle(vehicle)
    setLoadingQR(true)
    try {
      const data = await getVehicleQR(vehicle.id)
      setQrData(data)
    } catch {
      toast.error('Failed to load QR code')
    } finally {
      setLoadingQR(false)
    }
  }

  if (isLoading) {
    return <div className="page-container grid grid-cols-1 sm:grid-cols-2 gap-4">{[1,2].map(i => <SkeletonCard key={i} lines={3} />)}</div>
  }

  return (
    <div className="page-container max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-surface-900 dark:text-surface-100">{t('vehicles.title')}</h2>
          <p className="text-sm text-surface-400 mt-0.5">{vehicles.length} vehicle{vehicles.length !== 1 ? 's' : ''} registered</p>
        </div>
        <Button icon={<Plus size={14} />} size="sm" onClick={() => { reset(); setAddOpen(true) }}>
          {t('vehicles.add')}
        </Button>
      </div>

      {vehicles.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Car size={32} />}
            title={t('vehicles.no_vehicles')}
            description={t('vehicles.no_vehicles_desc')}
            action={{ label: t('vehicles.add'), onClick: () => setAddOpen(true), icon: <Plus size={14} /> }}
          />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {vehicles.map((vehicle) => (
            <Card key={vehicle.id} className="flex flex-col">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-surface-100 dark:bg-surface-800 flex items-center justify-center text-2xl">
                    {VEHICLE_TYPE_ICONS[vehicle.type] ?? '🚗'}
                  </div>
                  <div>
                    <p className="font-semibold text-surface-900 dark:text-surface-100">
                      {[vehicle.make, vehicle.model].filter(Boolean).join(' ') || t(`vehicles.types.${vehicle.type}`)}
                    </p>
                    <p className="text-xs text-surface-400">
                      {vehicle.color && <span>{vehicle.color} • </span>}
                      {vehicle.registration ?? 'No registration'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setDeleteId(vehicle.id)}
                  className="p-1.5 text-surface-400 hover:text-severity-critical rounded-lg hover:bg-severity-critical/10 transition-colors"
                  aria-label="Delete vehicle"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div className="text-xs text-surface-500 mb-4">
                Added {formatDate(vehicle.created_at)}
              </div>

              <div className="flex gap-2 mt-auto">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<QrCode size={14} />}
                  fullWidth
                  onClick={() => handleViewQR(vehicle)}
                >
                  {t('vehicles.qr_code')}
                </Button>
                <a
                  href={`/b/${vehicle.qr_code}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-shrink-0"
                >
                  <Button size="sm" variant="ghost" icon={<ExternalLink size={14} />}>Preview</Button>
                </a>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Info */}
      <div className="bg-surface-900 border border-surface-700 rounded-xl p-4">
        <p className="text-xs text-surface-400">
          <strong className="text-surface-300">💡 QR Sticker:</strong> Each vehicle gets a unique QR code. 
          Print it and attach to your windshield/helmet. When scanned, bystanders can see your blood group, 
          allergies, and trigger emergency SOS.
        </p>
      </div>

      {/* Add Modal */}
      <Modal open={addOpen} onClose={() => { setAddOpen(false); reset() }} title={t('vehicles.add')} size="sm">
        <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
          <Select
            label={t('vehicles.type')}
            options={[
              { value: 'car', label: t('vehicles.types.car') },
              { value: 'two_wheeler', label: t('vehicles.types.two_wheeler') },
              { value: 'truck', label: t('vehicles.types.truck') },
              { value: 'bus', label: t('vehicles.types.bus') },
            ]}
            {...register('type')}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label={`${t('vehicles.make')} (optional)`} {...register('make')} placeholder="e.g., Honda" />
            <Input label={`${t('vehicles.model')} (optional)`} {...register('model')} placeholder="e.g., City" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label={`${t('vehicles.color')} (optional)`} {...register('color')} placeholder="e.g., White" />
            <Input label={`${t('vehicles.registration')} (optional)`} {...register('registration')} placeholder="MH 01 AB 1234" />
          </div>
          <div className="flex gap-3">
            <Button type="button" variant="outline" fullWidth onClick={() => { setAddOpen(false); reset() }}>Cancel</Button>
            <Button type="submit" fullWidth loading={createMutation.isPending}>Add Vehicle</Button>
          </div>
        </form>
      </Modal>

      {/* QR Modal */}
      <Modal
        open={!!qrVehicle}
        onClose={() => { setQrVehicle(null); setQrData(null) }}
        title={`QR Code — ${qrVehicle?.make ?? 'Vehicle'}`}
        size="sm"
      >
        <div className="flex flex-col items-center gap-4">
          {loadingQR ? (
            <div className="w-48 h-48 bg-surface-800 rounded-xl animate-pulse flex items-center justify-center">
              <QrCode size={32} className="text-surface-600" />
            </div>
          ) : qrData?.qr_svg ? (
            <div
              className="w-48 h-48 bg-white rounded-xl p-4"
              dangerouslySetInnerHTML={{ __html: qrData.qr_svg }}
            />
          ) : (
            <div className="w-48 h-48 bg-surface-800 rounded-xl flex flex-col items-center justify-center gap-2">
              <QrCode size={32} className="text-surface-500" />
              <p className="text-xs text-surface-500">QR not available</p>
              <p className="text-xs text-surface-600 text-center px-4">Backend must implement /profile/qr endpoint</p>
            </div>
          )}
          <p className="text-xs text-surface-400 text-center">
            Print this QR sticker and attach to your windshield or helmet
          </p>
          {qrData?.qr_url && (
            <a href={qrData.qr_url} download className="w-full">
              <Button fullWidth icon={<Download size={14} />}>Download Sticker</Button>
            </a>
          )}
          <a href={`/b/${qrVehicle?.qr_code}`} target="_blank" rel="noreferrer" className="w-full">
            <Button fullWidth variant="secondary" icon={<ExternalLink size={14} />}>
              {t('vehicles.view_portal')}
            </Button>
          </a>
        </div>
      </Modal>

      {/* Delete confirm */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Remove Vehicle?" size="sm">
        <p className="text-sm text-surface-400 mb-4">The QR code will stop working. This cannot be undone.</p>
        <div className="flex gap-3">
          <Button variant="outline" fullWidth onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button
            variant="danger"
            fullWidth
            loading={deleteMutation.isPending}
            onClick={() => deleteId && deleteMutation.mutate(deleteId)}
          >
            Remove Vehicle
          </Button>
        </div>
      </Modal>
    </div>
  )
}
