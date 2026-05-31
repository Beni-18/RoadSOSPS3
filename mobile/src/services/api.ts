/**
 * API client for RoadSOS backend.
 * All calls are authenticated via JWT with automatic token refresh.
 *
 * Token Refresh Strategy (infinite-loop safe):
 *  - A module-level `isRefreshing` flag prevents concurrent refresh calls.
 *  - Requests that arrive while a refresh is in progress are queued and
 *    replayed once the new token is available.
 *  - Every request carries a `_isRetry` flag; a 401 on a retry throws
 *    AuthError immediately — no further refresh is attempted.
 *  - MAX RETRY COUNT = 1 per original request.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { SOSPacket } from '../types';

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000';
const TIMEOUT_MS = 8000;

// ─── ERROR TYPES ──────────────────────────────────────────────────────────────

/** Generic HTTP error (non-401, or other transport failures). */
class APIError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'APIError';
  }
}

/**
 * Thrown when authentication fails unrecoverably:
 *   - No refresh token available.
 *   - Refresh token is expired / rejected by server.
 *   - A retried request still returns 401.
 *
 * Catch this in UI layers to navigate to the Login screen.
 */
export class AuthError extends Error {
  constructor(message = 'Authentication failed. Please log in again.') {
    super(message);
    this.name = 'AuthError';
  }
}

// ─── TOKEN REFRESH STATE ──────────────────────────────────────────────────────

/** True while a /auth/refresh call is in-flight. */
let isRefreshing = false;

/**
 * Callbacks waiting for a new token.
 * Each subscriber is called with the fresh access_token (or rejected on failure).
 */
let refreshSubscribers: Array<(token: string) => void> = [];
let refreshRejecters: Array<(err: unknown) => void> = [];

/** Notify all queued subscribers that a new token is ready. */
function notifySubscribers(newToken: string): void {
  refreshSubscribers.forEach((cb) => cb(newToken));
  refreshSubscribers = [];
  refreshRejecters = [];
}

/** Reject all queued subscribers (refresh failed). */
function rejectSubscribers(err: unknown): void {
  refreshRejecters.forEach((cb) => cb(err));
  refreshSubscribers = [];
  refreshRejecters = [];
}

/**
 * Return a Promise that resolves with the new access_token once the
 * in-flight refresh completes, or rejects if it fails.
 */
function waitForRefresh(): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    refreshSubscribers.push(resolve);
    refreshRejecters.push(reject);
  });
}

// ─── TOKEN REFRESH LOGIC ──────────────────────────────────────────────────────

/**
 * Attempt to exchange the stored refresh_token for a new access_token.
 *
 * - If no refresh_token exists  → throws AuthError immediately.
 * - On server success           → saves new access_token, returns it.
 * - On server failure           → clears both tokens, throws AuthError.
 */
async function attemptTokenRefresh(): Promise<string> {
  const storedRefreshToken = await AsyncStorage.getItem('refresh_token');

  if (!storedRefreshToken) {
    throw new AuthError('No refresh token available.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE}/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: storedRefreshToken }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      // Refresh token is invalid/expired — wipe credentials.
      await AsyncStorage.multiRemove(['access_token', 'refresh_token']);
      throw new AuthError('Session expired. Please log in again.');
    }

    const { access_token } = (await res.json()) as { access_token: string };
    await AsyncStorage.setItem('access_token', access_token);
    return access_token;
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof AuthError) throw err;
    // Network / timeout error during refresh — also clear tokens.
    await AsyncStorage.multiRemove(['access_token', 'refresh_token']);
    throw new AuthError('Could not refresh session. Please log in again.');
  }
}

// ─── CORE REQUEST FUNCTION ────────────────────────────────────────────────────

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  requireAuth = true,
  _isRetry = false,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (requireAuth) {
    const token = await AsyncStorage.getItem('access_token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/v1${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timeout);
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }

  // ── Happy path ─────────────────────────────────────────────────────────────
  if (res.ok) {
    return res.json() as Promise<T>;
  }

  // ── 401 Handling ───────────────────────────────────────────────────────────
  if (res.status === 401 && requireAuth) {
    // Guard: this is already a retried request → do NOT refresh again.
    if (_isRetry) {
      throw new AuthError('Token invalid after refresh. Please log in again.');
    }

    // ── Case 1: A refresh is already in progress — queue and wait ─────────
    if (isRefreshing) {
      const newToken = await waitForRefresh(); // may throw AuthError
      // Retry this request once with the fresh token.
      return request<T>(method, path, body, requireAuth, true);
    }

    // ── Case 2: Initiate a refresh ─────────────────────────────────────────
    isRefreshing = true;
    try {
      const newToken = await attemptTokenRefresh();
      notifySubscribers(newToken);
      // Retry original request once.
      return request<T>(method, path, body, requireAuth, true);
    } catch (err) {
      rejectSubscribers(err);
      // Re-throw as AuthError (may already be one).
      if (err instanceof AuthError) throw err;
      throw new AuthError('Authentication failed.');
    } finally {
      isRefreshing = false;
    }
  }

  // ── Other HTTP errors ──────────────────────────────────────────────────────
  const errBody = await res.json().catch(() => ({ detail: res.statusText }));
  throw new APIError(res.status, (errBody as any).detail || 'Request failed');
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

// ─── NOMINATIM FALLBACK (OSM search API — works without API key) ───────────────
// Used when backend is unreachable (phone on mobile data, no WiFi to laptop)
// Nominatim: https://nominatim.org — free, requires User-Agent header only
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_UA  = 'RoadSOS-Emergency-App/1.0';

const AMENITY_TO_TYPE: Record<string, string> = {
  hospital: 'hospital',
  clinic: 'hospital',
  doctors: 'hospital',
  police: 'police',
  fire_station: 'fire',
  ambulance_station: 'ambulance',
  pharmacy: 'pharmacy',
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2
    + Math.cos(lat1 * Math.PI/180) * Math.cos(lat2 * Math.PI/180) * Math.sin(dLng/2)**2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

async function fetchNearbyFromNominatim(lat: number, lng: number, radiusKm = 15): Promise<any[]> {
  const amenities = ['hospital', 'clinic', 'police', 'fire_station', 'pharmacy'];
  const delta = radiusKm / 111; // degrees
  const viewbox = `${lng - delta},${lat + delta},${lng + delta},${lat - delta}`;

  const allResults: any[] = [];

  await Promise.all(amenities.map(async (amenity) => {
    try {
      const url = `${NOMINATIM_URL}?amenity=${amenity}&lat=${lat}&lon=${lng}`
        + `&format=json&limit=5&bounded=1&viewbox=${viewbox}`;
      const resp = await fetch(url, {
        headers: { 'User-Agent': NOMINATIM_UA, 'Accept': 'application/json' },
      });
      if (!resp.ok) return;
      const data: any[] = await resp.json();
      data.forEach((place: any) => {
        const placeLat = parseFloat(place.lat);
        const placeLng = parseFloat(place.lon);
        const distKm = haversineKm(lat, lng, placeLat, placeLng);
        allResults.push({
          id: `nom-${place.osm_type}${place.osm_id}`,
          name: place.name || place.display_name?.split(',')[0] || amenity,
          type: AMENITY_TO_TYPE[amenity] || 'other',
          lat: placeLat,
          lng: placeLng,
          phone: null,
          address: place.display_name?.split(',').slice(1, 3).join(',').trim() || null,
          distance_km: Math.round(distKm * 10) / 10,
          eta_minutes: Math.max(1, Math.round(distKm / 30 * 60)),
          verified: false,
        });
      });
    } catch { /* skip this amenity type on error */ }
  }));

  return allResults
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, 12);
}

// ─── SERVICES ─────────────────────────────────────────────────────────────────
const services = {
  nearby: async (lat: number, lng: number, severity = 'critical', radiusKm = 25) => {
    try {
      return await request<{ services: any[]; total: number; cached: boolean }>(
        'GET',
        `/services/nearby?lat=${lat}&lng=${lng}&severity=${severity}&radius_km=${radiusKm}`,
      );
    } catch {
      // Backend unreachable — query Nominatim (OSM) directly from device
      const svcs = await fetchNearbyFromNominatim(lat, lng, Math.min(radiusKm, 15));
      return { services: svcs, total: svcs.length, cached: false };
    }
  },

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
