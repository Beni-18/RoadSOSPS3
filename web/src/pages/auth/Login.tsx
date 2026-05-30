import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Phone, Shield, AlertTriangle, ChevronDown } from 'lucide-react'
import { toast } from 'sonner'
import { sendOTP, verifyOTP } from '@/lib/api/auth'
import { useAuthStore } from '@/stores/authStore'
import { Button } from '@/components/ui/Button'

const COUNTRY_CODES = [
  { code: '+91', flag: '🇮🇳', country: 'India' },
  { code: '+94', flag: '🇱🇰', country: 'Sri Lanka' },
  { code: '+880', flag: '🇧🇩', country: 'Bangladesh' },
  { code: '+977', flag: '🇳🇵', country: 'Nepal' },
  { code: '+66',  flag: '🇹🇭', country: 'Thailand' },
  { code: '+95',  flag: '🇲🇲', country: 'Myanmar' },
  { code: '+975', flag: '🇧🇹', country: 'Bhutan' },
]

type Step = 'phone' | 'otp'

export default function Login() {
  const navigate = useNavigate()
  const { setTokens, setUser } = useAuthStore()

  const [step, setStep] = useState<Step>('phone')
  const [countryCode, setCountryCode] = useState(COUNTRY_CODES[0])
  const [showCountryPicker, setShowCountryPicker] = useState(false)
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)

  const otpRefs = useRef<Array<HTMLInputElement | null>>([])

  // Cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return
    const t = setInterval(() => setResendCooldown((c) => c - 1), 1000)
    return () => clearInterval(t)
  }, [resendCooldown])

  const fullPhone = `${countryCode.code}${phone.replace(/\s+/g, '')}`

  const handleSendOTP = async () => {
    if (!phone.trim() || phone.replace(/\D/g, '').length < 7) {
      setError('Please enter a valid phone number')
      return
    }
    setError('')
    setLoading(true)
    try {
      await sendOTP({ phone: fullPhone })
      setStep('otp')
      setResendCooldown(60)
      toast.success(`OTP sent to ${fullPhone}`)
      setTimeout(() => otpRefs.current[0]?.focus(), 100)
    } catch (err: any) {
      console.error(err);
      setError(`Failed to send OTP: ${err.message || 'Unknown error'}`)
    } finally {
      setLoading(false)
    }
  }

  const handleOTPChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return
    const newOtp = [...otp]
    newOtp[index] = value.slice(-1)
    setOtp(newOtp)
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus()
    }
    // Auto-submit when all filled
    if (newOtp.every((d) => d !== '') && newOtp.join('').length === 6) {
      handleVerifyOTP(newOtp.join(''))
    }
  }

  const handleOTPKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus()
    }
  }

  const handleOTPPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (pasted.length === 6) {
      const newOtp = pasted.split('')
      setOtp(newOtp)
      otpRefs.current[5]?.focus()
      handleVerifyOTP(pasted)
    }
    e.preventDefault()
  }

  const handleVerifyOTP = async (otpCode?: string) => {
    const code = otpCode ?? otp.join('')
    if (code.length !== 6) {
      setError('Enter all 6 digits')
      return
    }
    setError('')
    setLoading(true)
    try {
      const res = await verifyOTP({ phone: fullPhone, otp: code })
      setTokens(res.access_token, res.refresh_token)
      setUser({
        user_id: res.user_id,
        role: res.role ?? 'DRIVER',
        fleet_id: res.fleet_id,
        name: res.name,
        phone: fullPhone,
      })
      toast.success('Welcome to RoadSOS!')
      navigate(res.role === 'FLEET_MANAGER' ? '/fleet/dashboard' : '/dashboard')
    } catch {
      setError('Invalid OTP. Please try again.')
      setOtp(['', '', '', '', '', ''])
      otpRefs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface-950 flex">
      <div id="recaptcha-container"></div>
      {/* Left panel — branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-surface-900 via-surface-900 to-primary-950 flex-col justify-between p-12 relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-primary-600/10 rounded-full blur-3xl" />

        <div className="relative">
          <div className="flex items-center gap-3 mb-16">
            <div className="w-10 h-10 rounded-xl bg-primary-600 flex items-center justify-center shadow-glow-red">
              <span className="text-white font-bold text-lg">RS</span>
            </div>
            <span className="text-white font-display font-bold text-xl">RoadSOS</span>
          </div>

          <h2 className="text-4xl font-display font-bold text-white leading-tight mb-6">
            Emergency Response<br />
            <span className="text-gradient-red">Platform</span>
          </h2>
          <p className="text-surface-400 text-lg leading-relaxed max-w-md">
            AI-powered crash detection, instant dispatch, and comprehensive incident management for drivers and fleet operators.
          </p>
        </div>

        {/* Feature highlights */}
        <div className="relative grid grid-cols-1 gap-4">
          {[
            { icon: '🚨', title: 'Auto Crash Detection', desc: 'AI detects crashes in 12ms' },
            { icon: '📡', title: 'Instant Dispatch', desc: 'Alerts services in < 30 seconds' },
            { icon: '📊', title: 'Analytics Dashboard', desc: 'Full incident history & reports' },
          ].map((f) => (
            <div key={f.title} className="flex items-center gap-3 glass rounded-xl p-4">
              <span className="text-2xl">{f.icon}</span>
              <div>
                <p className="text-white font-semibold text-sm">{f.title}</p>
                <p className="text-surface-400 text-xs">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel — login form */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg bg-primary-600 flex items-center justify-center">
              <span className="text-white font-bold text-sm">RS</span>
            </div>
            <span className="text-white font-display font-bold">RoadSOS</span>
          </div>

          <div className="mb-8">
            <h1 className="text-2xl font-display font-bold text-surface-50 mb-1">Sign in</h1>
            <p className="text-surface-400 text-sm">
              {step === 'phone' ? 'Enter your phone number to receive an OTP' : `OTP sent to ${fullPhone}`}
            </p>
          </div>

          {/* Phone step */}
          {step === 'phone' && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <label className="block text-sm font-medium text-surface-300 mb-1.5">Phone Number</label>
                <div className="flex gap-2">
                  {/* Country picker */}
                  <div className="relative">
                    <button
                      onClick={() => setShowCountryPicker(!showCountryPicker)}
                      className="h-10 px-3 flex items-center gap-1.5 bg-surface-800 border border-surface-700 rounded-lg text-sm text-surface-200 hover:bg-surface-700 transition-colors"
                    >
                      <span>{countryCode.flag}</span>
                      <span>{countryCode.code}</span>
                      <ChevronDown size={14} className="text-surface-400" />
                    </button>
                    {showCountryPicker && (
                      <div className="absolute top-12 left-0 z-50 bg-surface-800 border border-surface-700 rounded-xl shadow-modal w-56 overflow-hidden">
                        {COUNTRY_CODES.map((cc) => (
                          <button
                            key={cc.code}
                            onClick={() => { setCountryCode(cc); setShowCountryPicker(false) }}
                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-surface-200 hover:bg-surface-700 transition-colors"
                          >
                            <span>{cc.flag}</span>
                            <span>{cc.country}</span>
                            <span className="ml-auto text-surface-400">{cc.code}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    placeholder="9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, ''))}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendOTP()}
                    className="input-base flex-1 bg-surface-800 border-surface-700 text-surface-100 placeholder:text-surface-500"
                    autoFocus
                    aria-label="Phone number"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 text-severity-critical text-sm">
                  <AlertTriangle size={14} />
                  <span>{error}</span>
                </div>
              )}

              <Button
                fullWidth
                loading={loading}
                onClick={handleSendOTP}
                icon={<Phone size={16} />}
                size="lg"
              >
                {loading ? 'Sending OTP...' : 'Send OTP'}
              </Button>
            </div>
          )}

          {/* OTP step */}
          {step === 'otp' && (
            <div className="space-y-6 animate-fade-in">
              <div>
                <label className="block text-sm font-medium text-surface-300 mb-4">Enter 6-digit OTP</label>
                <div className="flex gap-2 justify-between" onPaste={handleOTPPaste}>
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { otpRefs.current[i] = el }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOTPChange(i, e.target.value)}
                      onKeyDown={(e) => handleOTPKeyDown(i, e)}
                      className="w-11 h-14 text-center text-xl font-bold input-base bg-surface-800 border-surface-700 text-surface-50"
                      aria-label={`OTP digit ${i + 1}`}
                    />
                  ))}
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 text-severity-critical text-sm">
                  <AlertTriangle size={14} />
                  <span>{error}</span>
                </div>
              )}

              <Button
                fullWidth
                loading={loading}
                onClick={() => handleVerifyOTP()}
                icon={<Shield size={16} />}
                size="lg"
              >
                {loading ? 'Verifying...' : 'Verify OTP'}
              </Button>

              <div className="flex items-center justify-between text-sm">
                <button
                  onClick={() => { setStep('phone'); setOtp(['', '', '', '', '', '']); setError('') }}
                  className="text-surface-400 hover:text-surface-200 transition-colors"
                >
                  ← Change number
                </button>
                <button
                  onClick={() => { handleSendOTP(); setOtp(['', '', '', '', '', '']) }}
                  disabled={resendCooldown > 0}
                  className="text-primary-400 hover:text-primary-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </div>
          )}

          <p className="mt-8 text-xs text-surface-600 text-center">
            By signing in, you agree to the RoadSOS Terms of Service and Privacy Policy
          </p>
        </div>
      </div>
    </div>
  )
}
