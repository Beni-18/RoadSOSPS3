/**
 * DispatchEngine — assembles and routes SOS packets.
 * Works offline (SMS) and online (API + WhatsApp + FCM).
 */

import * as SMS from 'expo-sms';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SOSPacket, OfflineQueueItem } from '../types';
import { api } from './api';
import { db } from '../db';
import { useProfileStore, useSOSStore } from '../store';

const OFFLINE_QUEUE_KEY = 'roadsos_offline_queue';

// ─── SMS MESSAGE BUILDER ──────────────────────────────────────────────────────
function buildSMSMessage(packet: SOSPacket, name: string, bloodGroup: string, allergy: string): string {
  const latStr = packet.location.lat.toFixed(4);
  const lngStr = packet.location.lng.toFixed(4);
  const code = packet.location.plus_code || 'N/A';
  const incId = `INC-DEMO`;

  // Keep under 160 chars
  return `🚨ROADSOS: ${name} may be in crash.\nLocation: maps.google.com/?q=${latStr},${lngStr}\nCode:${code}\nBlood:${bloodGroup}\nAllergy:${allergy}\nCall 108!`;
}

// ─── OFFLINE QUEUE ────────────────────────────────────────────────────────────
export class OfflineQueue {
  static async enqueue(packet: SOSPacket): Promise<void> {
    const existing = await this.getAll();
    const item: OfflineQueueItem = {
      id: `q-${Date.now()}`,
      incident_id: `offline-${Date.now()}`,
      payload: JSON.stringify(packet),
      created_at: Date.now(),
      sync_status: 'queued',
      retry_count: 0,
    };
    existing.push(item);
    await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(existing));
    useSOSStore.getState().setOfflineQueueCount(existing.filter(i => i.sync_status === 'queued').length);
  }

  static async getAll(): Promise<OfflineQueueItem[]> {
    const raw = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  }

  static async processQueue(): Promise<void> {
    const items = await this.getAll();
    const MAX_RETRIES = 5;
    const pending = items.filter(
      i => i.sync_status === 'queued' && (i.retry_count ?? 0) < MAX_RETRIES
    );
    if (pending.length === 0) return;

    // We keep track of updates to apply them safely to a fresh read
    const updates = new Map<string, Partial<OfflineQueueItem>>();

    for (const item of pending) {
      try {
        const packet: SOSPacket = JSON.parse(item.payload);
        await api.sos.sync([packet]);
        updates.set(item.id, { sync_status: 'sent' });
      } catch {
        const newRetryCount = (item.retry_count ?? 0) + 1;
        const newStatus = newRetryCount >= MAX_RETRIES ? 'failed' : 'queued';
        updates.set(item.id, { retry_count: newRetryCount, sync_status: newStatus });
        if (newStatus === 'failed') {
          console.warn('[OfflineQueue] Item permanently failed after max retries:', item.id);
        }
      }
    }

    // FIX: Race condition solved. Read the queue fresh right before writing
    // so we don't overwrite any items added while `api.sos.sync` was awaiting.
    const freshItems = await this.getAll();
    for (const item of freshItems) {
      const update = updates.get(item.id);
      if (update) {
        Object.assign(item, update);
      }
    }

    await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(freshItems));
    const remaining = freshItems.filter(i => i.sync_status === 'queued').length;
    useSOSStore.getState().setOfflineQueueCount(remaining);
  }

  static async getQueueCount(): Promise<number> {
    const items = await this.getAll();
    return items.filter(i => i.sync_status === 'queued').length;
  }
}


// ─── DISPATCH ENGINE ─────────────────────────────────────────────────────────
export async function dispatchSOS(packet: SOSPacket): Promise<{
  success: boolean;
  incident_id?: string;
  offline: boolean;
  channels: string[];
}> {
  const { medicalProfile, emergencyContacts, user } = useProfileStore.getState();

  // FIX: Generate a client-side ID immediately so offline/online share the same ID.
  const incidentId = packet.incident_id || `INC-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  packet.incident_id = incidentId;

  const name = user?.name || 'Unknown';
  const bloodGroup = medicalProfile?.blood_group || 'Unknown';
  const allergy = medicalProfile?.allergies?.[0] || 'None known';
  const channels: string[] = [];

  // ─── ALWAYS: Send SMS immediately (works offline) ─────────────────────────
  try {
    const isAvailable = await SMS.isAvailableAsync();
    if (isAvailable && emergencyContacts.length > 0) {
      const message = buildSMSMessage(packet, name, bloodGroup, allergy);
      const phones = emergencyContacts.map(c => c.phone);

      // Also add 108
      phones.push('108');

      await SMS.sendSMSAsync(phones, message);
      channels.push('sms');
    }
  } catch (err) {
    console.warn('[Dispatch] SMS failed:', err);
  }

  // ─── TRY ONLINE DISPATCH ──────────────────────────────────────────────────
  try {
    const response = await api.sos.trigger(packet);
    channels.push('api', 'whatsapp', 'fcm');
    useSOSStore.getState().setActiveIncident({
      id: response.incident_id, // server usually echoes back our packet.incident_id now
      user_id: user?.id,
      severity_score: packet.severity_score,
      severity_tier: packet.severity_tier,
      status: 'active',
      lat: packet.location.lat,
      lng: packet.location.lng,
      plus_code: packet.location.plus_code,
      road_name: packet.location.road_name,
      dispatched_to: response.dispatched_to || [],
      contacts_notified: response.contacts_notified || 0,
      created_at: new Date().toISOString(),
    });

    return { success: true, incident_id: response.incident_id, offline: false, channels };
  } catch (err) {
    console.warn('[Dispatch] Online dispatch failed, queuing offline:', err);

    // ─── OFFLINE: Queue for later sync ────────────────────────────────────
    await OfflineQueue.enqueue(packet);
    channels.push('offline_queued');

    // Create a local incident record using the persistent ID
    useSOSStore.getState().setActiveIncident({
      id: incidentId,
      severity_score: packet.severity_score,
      severity_tier: packet.severity_tier,
      status: 'active',
      lat: packet.location.lat,
      lng: packet.location.lng,
      plus_code: packet.location.plus_code,
      dispatched_to: [],
      contacts_notified: emergencyContacts.length,
      created_at: new Date().toISOString(),
    });

    return { success: true, incident_id: incidentId, offline: true, channels };
  }
}

// ─── GET CURRENT LOCATION ─────────────────────────────────────────────────────
export async function getCurrentLocation(): Promise<{
  lat: number;
  lng: number;
  accuracy: number;
  plus_code?: string;
} | null> {
  try {
    // FIX: Use getLastKnownPositionAsync for immediate response so SOS isn't blocked.
    let location = await Location.getLastKnownPositionAsync();

    // If absolutely no previous location exists, do a low-accuracy quick fetch
    if (!location) {
      location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced, // Faster than High
      });
    }

    if (!location) return null;

    return {
      lat: location.coords.latitude,
      lng: location.coords.longitude,
      accuracy: location.coords.accuracy || 0,
      plus_code: undefined, // Plus codes require additional library
    };
  } catch (err) {
    console.warn('[DispatchEngine] Could not get location:', err);
    return null;
  }
}
