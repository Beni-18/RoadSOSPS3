import apiClient from './client'

export interface VictimData {
  victim_name: string
  blood_group: string | null
  critical_allergies: string[]
  conditions: string[]
  medications: string[]
  emergency_contacts: Array<{ name: string; phone_masked: string }>
  emergency_numbers: { ambulance: string; police: string }
  bystander_sos_token: string
}

export interface BystanderSOSRequest {
  bystander_sos_token: string
  bystander_location?: { lat: number; lng: number } | null
  description?: string
}

export interface BystanderSOSResponse {
  incident_id: string
  dispatched: boolean
}

// No auth needed — use raw axios to avoid JWT interceptor
import axios from 'axios'
const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/v1'
const publicClient = axios.create({ baseURL: BASE_URL, timeout: 15000 })

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true'

export async function getVictimData(qrCode: string): Promise<VictimData> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 600))
    return {
      victim_name: 'Demo User',
      blood_group: 'O+',
      critical_allergies: ['Penicillin'],
      conditions: [],
      medications: [],
      emergency_contacts: [{ name: 'Spouse', phone_masked: '+91 ****** 8901' }],
      emergency_numbers: { ambulance: '108', police: '100' },
      bystander_sos_token: 'mock-sos-token-123'
    }
  }
  const res = await publicClient.get<VictimData>(`/bystander/${qrCode}`)
  return res.data
}

export async function triggerBystanderSOS(
  qrCode: string,
  data: BystanderSOSRequest
): Promise<BystanderSOSResponse> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 800))
    return {
      incident_id: 'INC-' + Math.random().toString(36).substring(7).toUpperCase(),
      dispatched: true
    }
  }
  const res = await publicClient.post<BystanderSOSResponse>(`/bystander/${qrCode}/sos`, data)
  return res.data
}

// Re-export for backward compat
export { apiClient }
