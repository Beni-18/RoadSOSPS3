import apiClient from './client'
import type { Vehicle, QRResponse } from './profile'

export interface CreateVehicleRequest {
  type: 'two_wheeler' | 'car' | 'truck' | 'bus'
  make?: string
  model?: string
  color?: string
  registration?: string
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true'

export async function createVehicle(data: CreateVehicleRequest): Promise<Vehicle> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 600))
    const id = Math.random().toString(36).substring(7)
    return {
      id,
      qr_code: `https://roadsos.com/b/QR${id}`,
      type: data.type,
      make: data.make,
      model: data.model,
      color: data.color,
      registration: data.registration,
      created_at: new Date().toISOString()
    }
  }
  const res = await apiClient.post<Vehicle>('/profile/vehicles', data)
  return res.data
}

export async function updateVehicle(id: string, data: Partial<CreateVehicleRequest>): Promise<Vehicle> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 600))
    return {
      id,
      qr_code: `https://roadsos.com/b/QR${id}`,
      type: data.type || 'car',
      make: data.make,
      model: data.model,
      color: data.color,
      registration: data.registration,
      created_at: new Date().toISOString()
    }
  }
  const res = await apiClient.put<Vehicle>(`/profile/vehicles/${id}`, data)
  return res.data
}

export async function deleteVehicle(id: string): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 500))
    return { deleted: true }
  }
  const res = await apiClient.delete<{ deleted: boolean }>(`/profile/vehicles/${id}`)
  return res.data
}

export async function getVehicleQR(vehicleId: string): Promise<QRResponse> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 500))
    return { qr_svg: '<svg></svg>', qr_url: `https://roadsos.com/b/MOCK${vehicleId}` }
  }
  const res = await apiClient.get<QRResponse>('/profile/qr', {
    params: { vehicle_id: vehicleId },
  })
  return res.data
}
