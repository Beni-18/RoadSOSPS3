import apiClient from './client'
import type { EmergencyContact } from './profile'

export interface CreateContactRequest {
  name: string
  phone: string
  relationship?: string
  whatsapp_opt_in?: boolean
  notify_order?: number
}

export interface UpdateContactRequest extends Partial<CreateContactRequest> {
  id: string
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true'

export async function createContact(data: CreateContactRequest): Promise<EmergencyContact> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 600))
    return {
      id: Math.random().toString(36).substring(7),
      name: data.name,
      phone: data.phone,
      relationship: data.relationship,
      notify_order: data.notify_order ?? 99,
      whatsapp_opt_in: data.whatsapp_opt_in ?? false
    }
  }
  const res = await apiClient.post<EmergencyContact>('/profile/contacts', data)
  return res.data
}

export async function updateContact(id: string, data: Partial<CreateContactRequest>): Promise<EmergencyContact> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 600))
    return {
      id,
      name: data.name || 'Updated Contact',
      phone: data.phone || '+91000000000',
      notify_order: 1,
      whatsapp_opt_in: true
    }
  }
  const res = await apiClient.put<EmergencyContact>(`/profile/contacts/${id}`, data)
  return res.data
}

export async function deleteContact(id: string): Promise<{ deleted: boolean }> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 500))
    return { deleted: true }
  }
  const res = await apiClient.delete<{ deleted: boolean }>(`/profile/contacts/${id}`)
  return res.data
}

export async function reorderContacts(orderedIds: string[]): Promise<{ updated: boolean }> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 400))
    return { updated: true }
  }
  const res = await apiClient.put<{ updated: boolean }>('/profile/contacts/reorder', {
    ordered_ids: orderedIds,
  })
  return res.data
}
