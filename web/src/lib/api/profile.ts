import apiClient from './client'

export interface MedicalProfile {
  blood_group?: string
  organ_donor?: boolean
  allergies?: string[]
  conditions?: string[]
  medications?: string[]
  insurance_no?: string
  insurance_co?: string
  health_id?: string
}

export interface EmergencyContact {
  id: string
  name: string
  phone: string
  relationship?: string
  notify_order: number
  whatsapp_opt_in: boolean
}

export interface Vehicle {
  id: string
  qr_code: string
  type: 'two_wheeler' | 'car' | 'truck' | 'bus'
  make?: string
  model?: string
  color?: string
  registration?: string
  created_at: string
}

export interface UserProfile {
  user_id: string
  name: string
  phone: string
  country_code: string
  locale: string
  created_at: string
  medical: MedicalProfile
  emergency_contacts: EmergencyContact[]
  vehicles: Vehicle[]
}

export interface ProfileUpdateRequest {
  name?: string
  country_code?: string
  locale?: string
}

export interface QRResponse {
  qr_svg: string
  qr_url: string
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true'

let MOCK_PROFILE: UserProfile = {
  user_id: 'USR-123',
  name: 'Demo Driver',
  phone: '+919876543210',
  country_code: 'IN',
  locale: 'en',
  created_at: new Date('2024-01-01').toISOString(),
  medical: { blood_group: 'O+', organ_donor: true, allergies: ['Penicillin'] },
  emergency_contacts: [
    { id: '1', name: 'John Doe', phone: '+919876543211', relationship: 'Spouse', notify_order: 1, whatsapp_opt_in: true }
  ],
  vehicles: [
    { id: 'V1', qr_code: 'https://roadsos.com/b/QR123', type: 'car', make: 'Honda', model: 'City', registration: 'TN 01 AB 1234', created_at: new Date().toISOString() }
  ]
}

export async function getMyProfile(): Promise<UserProfile> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 400))
    return JSON.parse(JSON.stringify(MOCK_PROFILE))
  }
  const res = await apiClient.get<UserProfile>('/profile/me')
  return res.data
}

export async function updateProfile(data: ProfileUpdateRequest): Promise<{ updated: boolean }> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 600))
    MOCK_PROFILE = { ...MOCK_PROFILE, ...data }
    return { updated: true }
  }
  const res = await apiClient.put<{ updated: boolean }>('/profile', data)
  return res.data
}

export async function updateMedicalProfile(data: MedicalProfile): Promise<{ updated: boolean }> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 600))
    MOCK_PROFILE.medical = { ...MOCK_PROFILE.medical, ...data }
    return { updated: true }
  }
  const res = await apiClient.put<{ updated: boolean }>('/profile/medical', data)
  return res.data
}

export async function getQRCode(vehicleId: string): Promise<QRResponse> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 500))
    return { qr_svg: '<svg></svg>', qr_url: `https://roadsos.com/b/MOCK${vehicleId}` }
  }
  const res = await apiClient.get<QRResponse>('/profile/qr', { params: { vehicle_id: vehicleId } })
  return res.data
}

export async function deleteAccount(): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 800))
    return { deleted: true }
  }
  const res = await apiClient.delete<{ deleted: boolean }>('/profile/me')
  return res.data
}
