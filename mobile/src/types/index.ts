// Global type declarations for RoadSOS

export interface User {
  id: string;
  phone: string;
  name?: string;
  fcm_token?: string;
}

export interface MedicalProfile {
  blood_group?: string;
  allergies: string[];
  conditions: string[];
  medications: string[];
  insurance_no?: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship?: string;
  whatsapp_enabled: boolean;
}

export interface Vehicle {
  id: string;
  type: 'two_wheeler' | 'car' | 'truck' | 'bus';
  make?: string;
  model?: string;
  registration_no?: string;
  qr_code: string;
}

export interface EmergencyService {
  id: string;
  name: string;
  type: 'hospital' | 'police' | 'ambulance' | 'towing' | 'puncture' | 'fuel';
  sub_type?: string;
  lat: number;
  lng: number;
  phone?: string;
  distance_km?: number;
  eta_minutes?: number;
  address?: string;
  verified: boolean;
}

export type SeverityTier = 'noise' | 'possible' | 'probable' | 'critical';

export interface SOSPacket {
  device_id: string;
  incident_id?: string; // Optional client-generated UUID for offline reconciliation
  triggered_by: 'auto_ml' | 'manual' | 'bystander';
  severity_score: number;
  severity_tier: SeverityTier;
  location: {
    lat: number;
    lng: number;
    accuracy_m?: number;
    plus_code?: string;
    road_name?: string;
  };
  sensor_snapshot?: {
    delta_v?: number;
    impact_axis?: string;
    pre_impact_speed?: number;
  };
  vehicle_id?: string;
}

export interface Incident {
  id: string;
  user_id?: string;
  severity_score: number;
  severity_tier: SeverityTier;
  status: 'active' | 'resolved' | 'cancelled';
  lat: number;
  lng: number;
  plus_code?: string;
  road_name?: string;
  dispatched_to: DispatchedService[];
  contacts_notified: number;
  created_at: string;
  resolved_at?: string;
  resolution_type?: string;
}

export interface DispatchedService {
  type: string;
  name: string;
  phone?: string;
  distance_km?: number;
  eta_minutes?: number;
  status: 'notified' | 'dialing' | 'failed';
}

export interface DispatchStatus {
  channel: 'sms' | 'whatsapp' | 'fcm' | 'api' | 'voice';
  recipient: string;
  status: 'sending' | 'sent' | 'delivered' | 'failed';
  timestamp: string;
}

export interface OfflineQueueItem {
  id: string;
  incident_id: string;
  payload: string; // JSON string of SOSPacket
  created_at: number; // Unix timestamp
  sync_status: 'queued' | 'sent' | 'failed';
  retry_count: number;
}

export interface Hazard {
  id: string;
  type: 'pothole' | 'animal' | 'accident' | 'waterlogging' | 'other';
  lat: number;
  lng: number;
  severity: 1 | 2 | 3;
  reported_count: number;
  expires_at: string;
}

export interface CrashDetectionState {
  isMonitoring: boolean;
  currentScore: number;
  detectedAt: Date | null;
  severity: SeverityTier;
  countdownActive: boolean;
  countdownSeconds: number;
}

export interface AppSettings {
  auto_detect_crashes: boolean;
  sensitivity: 'low' | 'medium' | 'high';
  auto_dial_emergency: boolean;
  countdown_seconds: number;
  voice_sos_language: string;
  telemetry_sharing: boolean;
  offline_cache_radius_km: number;
}
