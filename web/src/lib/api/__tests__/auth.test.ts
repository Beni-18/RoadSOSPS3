/**
 * Tests for web/src/lib/api/auth.ts
 * Validates mock-mode behaviour and request structure.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// We test the mock-data path since VITE_USE_MOCK_DATA='true' in setup.ts
// Dynamic import so env vars are already set by setup.ts
describe('Auth API (mock mode)', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.restoreAllMocks()
    // Ensure mock mode is active for every test
    import.meta.env.VITE_USE_MOCK_DATA = 'true'
  })

  it('sendOTP returns otp_sent=true and expires_in=300', async () => {
    const { sendOTP } = await import('../auth')
    const result = await sendOTP({ phone: '+919876543210' })
    expect(result).toEqual({ otp_sent: true, expires_in: 300 })
  })

  it('verifyOTP with correct code returns tokens', async () => {
    const { verifyOTP } = await import('../auth')
    const result = await verifyOTP({ phone: '+919876543210', otp: '123456' })
    expect(result).toHaveProperty('access_token')
    expect(result).toHaveProperty('refresh_token')
    expect(result).toHaveProperty('user_id')
    expect(result.is_new_user).toBe(false)
    expect(result.role).toBe('DRIVER')
  })

  it('verifyOTP with wrong code throws error', async () => {
    const { verifyOTP } = await import('../auth')
    await expect(
      verifyOTP({ phone: '+919876543210', otp: '000000' })
    ).rejects.toThrow('Invalid OTP')
  })

  it('refreshAccessToken returns new access token', async () => {
    const { refreshAccessToken } = await import('../auth')
    const result = await refreshAccessToken('mock-refresh-token')
    expect(result).toHaveProperty('access_token')
    expect(result.access_token).toBe('mock-jwt-token-new')
  })

  it('OTPSendResponse has correct shape', async () => {
    const { sendOTP } = await import('../auth')
    const result = await sendOTP({ phone: '+910000000000' })
    expect(typeof result.otp_sent).toBe('boolean')
    expect(typeof result.expires_in).toBe('number')
  })

  it('OTPVerifyResponse includes all required fields', async () => {
    const { verifyOTP } = await import('../auth')
    const result = await verifyOTP({ phone: '+919876543210', otp: '123456' })
    const requiredKeys = ['access_token', 'refresh_token', 'user_id', 'is_new_user', 'role']
    for (const key of requiredKeys) {
      expect(result).toHaveProperty(key)
    }
  })
})
