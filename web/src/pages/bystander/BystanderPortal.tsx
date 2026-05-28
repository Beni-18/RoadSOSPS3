import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Phone, Zap, Heart, MapPin, ChevronDown, ExternalLink, CheckCircle } from 'lucide-react'
import { getVictimData, triggerBystanderSOS } from '@/lib/api/bystander'
import { cn } from '@/lib/utils/cn'

// ─── First Aid Guide ──────────────────────────────────────
const FIRST_AID_STEPS = [
  {
    id: 'safety',
    emoji: '👁️',
    title: '1. Scene Safety',
    content: 'Stop safely, turn on hazard lights. Look for fuel leaks, fire, or electrical hazards. Do NOT approach if unsafe — call 108 and wait. Keep bystanders 10m back.',
  },
  {
    id: 'responsiveness',
    emoji: '🤚',
    title: '2. Check Responsiveness',
    content: 'Approach calmly. Tap shoulders firmly and shout "CAN YOU HEAR ME?" Check if eyes open, victim responds. If no response → unconscious.',
  },
  {
    id: 'help',
    emoji: '📞',
    title: '3. Call for Help',
    content: 'If alone — call 108 FIRST, then give first aid. Tell them: your exact location, number of victims, nature of injuries, type of accident.',
  },
  {
    id: 'recovery',
    emoji: '↩️',
    title: '4. Recovery Position',
    content: 'Use if breathing but unconscious (not if spinal injury suspected). Kneel beside victim, place nearest arm at right angle, roll toward you supporting head, tilt head back to keep airway open.',
  },
  {
    id: 'cpr',
    emoji: '❤️',
    title: '5. CPR (No Breathing)',
    content: 'Start if not breathing normally and unresponsive. Place heel of hand on centre of chest. Push hard and fast 5–6 cm deep at 100–120/min. Do 30 compressions then 2 rescue breaths. Repeat until breathing returns.',
  },
  {
    id: 'bleeding',
    emoji: '🩹',
    title: '6. Bleeding Control',
    content: 'Apply firm, direct pressure with clean cloth. Do NOT lift cloth — add more on top. Elevate injured limb above heart. Keep pressure 10+ minutes. For limb: tourniquet 5–7cm above wound.',
  },
  {
    id: 'shock',
    emoji: '🛌',
    title: '7. Shock Management',
    content: 'Signs: pale/clammy skin, rapid weak pulse, confusion. Lay flat, elevate legs 30cm (if no spinal injury). Keep warm. Do NOT give food or water. Talk calmly.',
  },
]

export default function BystanderPortal() {
  const { code } = useParams<{ code: string }>()
  const { t } = useTranslation()
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [sosStep, setSosStep] = useState<'idle' | 'locating' | 'ready' | 'sending' | 'sent' | 'error'>('idle')
  const [incidentId, setIncidentId] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [openAidStep, setOpenAidStep] = useState<string | null>(null)
  const [showFirstAid, setShowFirstAid] = useState(false)
  const [sosError, setSosError] = useState('')

  // Fetch victim data
  const { data: victim, isLoading, error } = useQuery({
    queryKey: ['bystander', code],
    queryFn: () => getVictimData(code!),
    enabled: !!code,
    retry: 2,
    staleTime: 1000 * 30,
  })

  // Pre-fetch GPS on load
  useEffect(() => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
      { timeout: 8000, enableHighAccuracy: true }
    )
  }, [])

  const handleSOS = useCallback(async () => {
    if (sosStep === 'idle') {
      setSosStep('ready')
      return
    }

    if (sosStep === 'ready') {
      setSosStep('sending')
      setSosError('')
      try {
        const res = await triggerBystanderSOS(code!, {
          bystander_sos_token: victim!.bystander_sos_token,
          bystander_location: userLocation,
          description: description.trim() || 'Triggered by bystander via QR code',
        })
        setIncidentId(res.incident_id)
        setSosStep('sent')
      } catch {
        setSosError('Failed to send SOS. Please call 108 directly.')
        setSosStep('error')
      }
    }

    if (sosStep === 'error') {
      setSosStep('ready')
    }
  }, [sosStep, code, victim, userLocation, description])

  // ─── Loading ────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-950 flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 border-4 border-surface-800 border-t-primary-600 rounded-full animate-spin" />
        <p className="text-surface-400 text-sm">{t('bystander.loading')}</p>
      </div>
    )
  }

  // ─── Error ──────────────────────────────────────────────
  if (error || !victim) {
    return (
      <div className="min-h-screen bg-surface-950 flex flex-col items-center justify-center p-6 text-center gap-4">
        <div className="text-5xl">⚠️</div>
        <h2 className="text-severity-critical text-xl font-bold">{t('bystander.qr_invalid')}</h2>
        <p className="text-surface-400 text-sm max-w-xs">
          This QR code is invalid or has expired. Please call emergency services directly.
        </p>
        <a
          href="tel:108"
          className="mt-4 inline-flex items-center gap-2 bg-primary-600 text-white font-bold text-lg px-8 py-4 rounded-2xl hover:bg-primary-700 transition-colors"
        >
          <Phone size={20} />
          Call 108 Now
        </a>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface-950 pb-12">
      <div className="max-w-md mx-auto px-4">
        {/* Header */}
        <div className="flex items-center gap-3 py-5 border-b border-surface-800 mb-5">
          <div className="w-10 h-10 rounded-lg bg-primary-600/20 border border-primary-600/40 flex items-center justify-center animate-pulse-glow">
            <span className="text-primary-400 text-xl">🚨</span>
          </div>
          <div>
            <h1 className="text-primary-400 font-bold text-lg tracking-widest uppercase">
              {t('bystander.emergency')}
            </h1>
            <p className="text-surface-400 text-xs">
              {t('bystander.medical_info_for', { name: victim.victim_name })}
            </p>
          </div>
        </div>

        {/* Blood Group — most critical, always first */}
        <div className="bg-surface-900 border-2 border-primary-600 rounded-2xl p-5 flex items-center gap-4 mb-3 shadow-glow-red">
          <span className="text-4xl">🩸</span>
          <div>
            <p className="text-primary-400 text-xs font-bold tracking-widest uppercase mb-1">
              {t('bystander.blood_group')}
            </p>
            <p className="text-white text-5xl font-black leading-none">
              {victim.blood_group ?? 'NOT ON FILE'}
            </p>
          </div>
        </div>

        {/* Critical Allergies */}
        {victim.critical_allergies.length > 0 && (
          <div className="bg-[#1C0A00] border-2 border-severity-high rounded-2xl p-4 flex items-start gap-3 mb-3">
            <span className="text-2xl mt-0.5">⚠️</span>
            <div>
              <p className="text-severity-high text-xs font-bold tracking-widest uppercase mb-1">
                {t('bystander.critical_allergies')}
              </p>
              <p className="text-orange-200 text-xl font-extrabold">
                {victim.critical_allergies.join(', ')}
              </p>
              <p className="text-orange-900 text-xs mt-1">{t('bystander.do_not_administer')}</p>
            </div>
          </div>
        )}

        {/* Medical Conditions */}
        {victim.conditions.length > 0 && (
          <div className="bg-surface-800 rounded-xl p-4 mb-3">
            <p className="text-surface-500 text-xs font-bold tracking-widest uppercase mb-2">
              {t('bystander.conditions')}
            </p>
            <p className="text-surface-100 text-base font-semibold">
              {victim.conditions.join(', ')}
            </p>
          </div>
        )}

        {/* ─── ACTIONS ─────────────────────────────────── */}
        <div className="flex flex-col gap-3 my-5">
          {/* Call ambulance */}
          <a
            href={`tel:${victim.emergency_numbers.ambulance}`}
            className="flex items-center justify-center gap-3 bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white font-black text-xl py-5 rounded-2xl transition-colors shadow-glow-red"
            aria-label={`Call ${victim.emergency_numbers.ambulance}`}
          >
            <Phone size={24} />
            {t('bystander.call_ambulance', { number: victim.emergency_numbers.ambulance })}
          </a>

          {/* SOS trigger */}
          {sosStep === 'sent' ? (
            <div className="bg-[#052E16] border-2 border-severity-resolved rounded-2xl p-5">
              <div className="flex items-center gap-2 text-severity-resolved font-black text-lg mb-2">
                <CheckCircle size={20} />
                {t('bystander.sos_sent')}
              </div>
              <p className="text-green-300 text-sm">Incident ID: {incidentId}</p>
              <p className="text-green-400 text-sm mt-1">{t('bystander.sos_sent_sub')}</p>
            </div>
          ) : (
            <>
              {sosStep === 'ready' && (
                <div className="bg-surface-800 rounded-xl p-4 mb-2">
                  <label className="block text-xs font-bold text-surface-400 uppercase tracking-wider mb-2">
                    What do you see? (optional)
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Car accident, person unconscious..."
                    rows={2}
                    className="w-full bg-surface-700 border border-surface-600 rounded-lg p-3 text-surface-100 text-sm resize-none outline-none focus:border-primary-500"
                  />
                  {userLocation && (
                    <div className="flex items-center gap-2 mt-2 text-xs text-severity-resolved">
                      <MapPin size={12} />
                      <span>Location: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}</span>
                    </div>
                  )}
                </div>
              )}

              <button
                onClick={handleSOS}
                disabled={sosStep === 'sending'}
                className={cn(
                  'flex items-center justify-center gap-3 text-white font-black text-lg py-5 rounded-2xl transition-all w-full',
                  sosStep === 'idle' && 'bg-[#EA580C] hover:bg-orange-600 active:bg-orange-700',
                  sosStep === 'ready' && 'bg-[#B45309] hover:bg-amber-700 animate-pulse',
                  sosStep === 'sending' && 'bg-surface-700 cursor-not-allowed',
                  sosStep === 'error' && 'bg-surface-700',
                )}
              >
                <Zap size={22} />
                {sosStep === 'idle' && t('bystander.trigger_sos')}
                {sosStep === 'ready' && t('bystander.confirm_sos')}
                {sosStep === 'sending' && t('bystander.sos_sending')}
                {sosStep === 'error' && '❌ Failed — Tap to retry'}
              </button>

              {sosStep === 'ready' && (
                <p className="text-center text-orange-400 text-xs">
                  {t('bystander.sos_confirm_note')}
                </p>
              )}
              {sosError && (
                <p className="text-center text-severity-critical text-xs">{sosError}</p>
              )}
            </>
          )}

          {/* First Aid Guide */}
          <button
            onClick={() => setShowFirstAid(!showFirstAid)}
            className="flex items-center justify-center gap-3 bg-accent-700 hover:bg-accent-600 text-white font-bold text-base py-4 rounded-2xl transition-colors"
          >
            <Heart size={20} />
            {t('bystander.first_aid')}
            <ChevronDown
              size={18}
              className={cn('transition-transform', showFirstAid && 'rotate-180')}
            />
          </button>
        </div>

        {/* First Aid Guide Accordion */}
        {showFirstAid && (
          <div className="flex flex-col gap-2 mb-5 animate-slide-down">
            {FIRST_AID_STEPS.map((step) => {
              const isOpen = openAidStep === step.id
              return (
                <div
                  key={step.id}
                  className={cn(
                    'rounded-xl overflow-hidden transition-all',
                    isOpen ? 'border-2 border-accent-600 bg-surface-900' : 'border border-surface-700 bg-surface-800',
                  )}
                >
                  <button
                    onClick={() => setOpenAidStep(isOpen ? null : step.id)}
                    className="w-full flex items-center gap-3 p-4 text-left"
                    aria-expanded={isOpen}
                  >
                    <span className="text-2xl flex-shrink-0">{step.emoji}</span>
                    <span className={cn(
                      'font-semibold flex-1 text-sm',
                      isOpen ? 'text-accent-300' : 'text-surface-200',
                    )}>
                      {step.title}
                    </span>
                    <ChevronDown
                      size={16}
                      className={cn('text-surface-400 flex-shrink-0 transition-transform', isOpen && 'rotate-180')}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 border-t border-surface-700 pt-3">
                      <p className="text-surface-300 text-sm leading-relaxed">{step.content}</p>
                      {step.id === 'help' && (
                        <a
                          href={`tel:${victim.emergency_numbers.ambulance}`}
                          className="mt-3 inline-flex items-center gap-2 bg-primary-600 text-white text-sm font-bold px-4 py-2 rounded-lg"
                        >
                          <Phone size={14} />
                          Call {victim.emergency_numbers.ambulance}
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Emergency Contacts */}
        {victim.emergency_contacts.length > 0 && (
          <div className="bg-surface-800 rounded-xl p-4 mb-3">
            <p className="text-surface-500 text-xs font-bold tracking-widest uppercase mb-3">
              {t('bystander.contacts')}
            </p>
            {victim.emergency_contacts.map((c, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-surface-700 last:border-0">
                <span className="text-surface-200 text-sm">{c.name}</span>
                <span className="text-surface-400 text-sm font-mono">{c.phone_masked}</span>
              </div>
            ))}
          </div>
        )}

        {/* Your location */}
        {userLocation && (
          <div className="bg-surface-800 rounded-xl p-4 mb-3">
            <p className="text-surface-500 text-xs font-bold tracking-widest uppercase mb-2">
              {t('bystander.your_location')}
            </p>
            <p className="text-surface-300 text-sm font-mono mb-2">
              {userLocation.lat.toFixed(5)}, {userLocation.lng.toFixed(5)}
            </p>
            <a
              href={`https://maps.google.com/?q=${userLocation.lat},${userLocation.lng}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-accent-400 text-xs hover:text-accent-300"
            >
              {t('bystander.open_maps')}
              <ExternalLink size={12} />
            </a>
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-surface-700 text-xs mt-8">
          {t('bystander.footer')} • {new Date().toLocaleTimeString()}
        </p>
      </div>
    </div>
  )
}
