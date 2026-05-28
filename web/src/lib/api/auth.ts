import apiClient from './client'

export interface OTPSendRequest {
  phone: string
}

export interface OTPSendResponse {
  otp_sent: boolean
  expires_in: number
}

export interface OTPVerifyRequest {
  phone: string
  otp: string
}

export interface OTPVerifyResponse {
  access_token: string
  refresh_token: string
  user_id: string
  is_new_user: boolean
  role: 'DRIVER' | 'FLEET_MANAGER'
  fleet_id?: string
  name?: string
}

export interface RefreshResponse {
  access_token: string
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true'

export async function sendOTP(data: OTPSendRequest): Promise<OTPSendResponse> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 800))
    return { otp_sent: true, expires_in: 300 }
  }
  const res = await apiClient.post<OTPSendResponse>('/auth/otp/send', data)
  return res.data
}

export async function verifyOTP(data: OTPVerifyRequest): Promise<OTPVerifyResponse> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 800))
    if (data.otp !== '123456') throw new Error('Invalid OTP')
    return {
      access_token: 'mock-jwt-token',
      refresh_token: 'mock-refresh-token',
      user_id: 'USR-123',
      is_new_user: false,
      role: 'DRIVER',
      name: 'Demo Driver'
    }
  }
  const res = await apiClient.post<OTPVerifyResponse>('/auth/otp/verify', data)
  return res.data
}

export async function refreshAccessToken(refreshToken: string): Promise<RefreshResponse> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 500))
    return { access_token: 'mock-jwt-token-new' }
  }
  const res = await apiClient.post<RefreshResponse>('/auth/refresh', {
    refresh_token: refreshToken,
  })
  return res.data
}
