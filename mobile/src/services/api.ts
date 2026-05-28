/**
 * API client for RoadSOS backend.
 * All calls are authenticated via JWT.
 * Fails gracefully — offline fallback handled by callers.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { SOSPacket } from '../types';

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000';
const TIMEOUT_MS = 8000;

class APIError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function getAuthHeader(): Promise<Record<string, string>> {
  const token = await AsyncStorage.getItem('access_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  requireAuth = true,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (requireAuth) {
    Object.assign(headers, await getAuthHeader());
  }

  try {
    const res = await fetch(`${API_BASE}/v1${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new APIError(res.status, err.detail || 'Request failed');
    }

    return res.json() as Promise<T>;
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}

// ─── AUTH ─────────────────────────────────────────────────────────────────────
const auth = {
  sendOTP: (phone: string) =>
    request<{ otp_sent: boolean; expires_in: number }>(
      'POST', '/auth/otp/send', { phone }, false
    ),

  verifyOTP: (phone: string, otp: string) =>
    request<{
      access_token: string;
      refresh_token: string;
      user_id: string;
      is_new_user: boolean;
    }>('POST', '/auth/otp/verify', { phone, otp }, false),

  refresh: (refreshToken: string) =>
    request<{ access_token: string }>(
      'POST', '/auth/refresh', { refresh_token: refreshToken }, false
    ),
};

// ─── SOS ──────────────────────────────────────────────────────────────────────
const sos = {
  trigger: (packet: SOSPacket) =>
    request<{
      incident_id: string;
      status: string;
      dispatched_to: any[];
      contacts_notified: number;
      bystander_url: string;
    }>('POST', '/sos/trigger', packet),

  cancel: (incidentId: string, reason: string) =>
    request<{ cancelled: boolean }>('POST', `/sos/${incidentId}/cancel`, { reason }),

  resolve: (incidentId: string) =>
    request<{ resolved: boolean }>('POST', `/sos/${incidentId}/resolve`, {
      resolution: 'services_arrived',
    }),

  sync: (packets: SOSPacket[]) =>
    request<{ synced: number; failed: number }>('POST', '/sos/sync', { packets }),
};

// ─── SERVICES ─────────────────────────────────────────────────────────────────
const services = {
  nearby: (lat: number, lng: number, severity = 'critical', radiusKm = 25) =>
    request<{ services: any[]; total: number; cached: boolean }>(
      'GET',
      `/services/nearby?lat=${lat}&lng=${lng}&severity=${severity}&radius_km=${radiusKm}`,
    ),

  cache: (lat: number, lng: number, radiusKm = 100) =>
    request<{ services: any[]; total: number; cache_valid_until: string }>(
      'GET',
      `/services/cache?lat=${lat}&lng=${lng}&radius_km=${radiusKm}`,
    ),
};

// ─── PROFILE ──────────────────────────────────────────────────────────────────
const profile = {
  get: () => request<any>('GET', '/profile/me'),

  update: (data: { name?: string; fcm_token?: string }) =>
    request<{ updated: boolean }>('PUT', '/profile/me', data),

  updateMedical: (medical: any) =>
    request<{ updated: boolean }>('PUT', '/profile/medical', medical),

  addContact: (contact: { name: string; phone: string; relationship?: string; whatsapp_enabled?: boolean }) =>
    request<any>('POST', '/profile/contacts', contact),

  deleteContact: (id: string) =>
    request<{ deleted: boolean }>('DELETE', `/profile/contacts/${id}`),

  addVehicle: (vehicle: { type: string; make?: string; model?: string; registration_no?: string }) =>
    request<any>('POST', '/profile/vehicles', vehicle),

  getQR: (vehicleId: string) =>
    request<{ qr_svg: string; qr_url: string }>('GET', `/profile/qr?vehicle_id=${vehicleId}`),
};

// ─── BYSTANDER ────────────────────────────────────────────────────────────────
const bystander = {
  getVictimInfo: (qrCode: string) =>
    request<{
      victim_name: string;
      blood_group: string;
      critical_allergies: string[];
      conditions: string[];
      emergency_contacts: any[];
      emergency_numbers: { ambulance: string; police: string };
      bystander_sos_token: string;
    }>('GET', `/bystander/${qrCode}`, undefined, false),

  triggerSOS: (qrCode: string, token: string, location: any, description?: string) =>
    request<{ incident_id: string; dispatched: boolean }>(
      'POST',
      `/bystander/${qrCode}/sos`,
      { bystander_sos_token: token, bystander_location: location, description },
      false,
    ),
};

// ─── HAZARDS ──────────────────────────────────────────────────────────────────
const hazards = {
  get: (lat: number, lng: number, radiusKm = 5) =>
    request<{ hazards: any[] }>('GET', `/hazards?lat=${lat}&lng=${lng}&radius_km=${radiusKm}`),

  report: (type: string, lat: number, lng: number, severity: number) =>
    request<{ hazard_id: string }>('POST', '/hazards/report', { type, lat, lng, severity }),
};

// ─── INCIDENTS ────────────────────────────────────────────────────────────────
const incidents = {
  list: () => request<{ incidents: any[] }>('GET', '/incidents'),
  get: (id: string) => request<any>('GET', `/incidents/${id}`),
  getReport: (id: string) => request<{ report_url: string }>('GET', `/incidents/${id}/report`),
};

// ─── TELEMETRY ────────────────────────────────────────────────────────────────
const telemetry = {
  send: (sessionId: string, events: any[]) =>
    request<{ received: number }>('POST', '/telemetry/events', {
      session_id: sessionId,
      consent_version: '1.0',
      events,
    }),
};

export const api = { auth, sos, services, profile, bystander, hazards, incidents, telemetry };
export type APIType = typeof api;
