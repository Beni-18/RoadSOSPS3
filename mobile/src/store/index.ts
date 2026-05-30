import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  CrashDetectionState,
  SeverityTier,
  Incident,
  DispatchStatus,
  EmergencyService,
  User,
  MedicalProfile,
  EmergencyContact,
  Vehicle,
  AppSettings,
  Hazard,
} from '../types';

// ─── CRASH DETECTION STORE ────────────────────────────────────────────────────
interface CrashStore extends CrashDetectionState {
  startMonitoring: () => void;
  stopMonitoring: () => void;
  onCrashDetected: (score: number) => void;
  cancelSOS: () => void;
  confirmSOS: () => void;
  tickCountdown: () => void;
  resetCrash: () => void;
}

export const useCrashStore = create<CrashStore>((set, get) => ({
  isMonitoring: false,
  currentScore: 0,
  detectedAt: null,
  severity: 'noise',
  countdownActive: false,
  countdownSeconds: 20,

  startMonitoring: () => set({ isMonitoring: true }),
  stopMonitoring: () => set({ isMonitoring: false }),

  onCrashDetected: (score: number) => {
    const tier: SeverityTier =
      score >= 0.85 ? 'critical' :
      score >= 0.60 ? 'probable' :
      score >= 0.35 ? 'possible' : 'noise';

    if (tier === 'noise') return;

    const seconds = tier === 'critical' ? 10 : 20;

    set({
      currentScore: score,
      detectedAt: new Date(),
      severity: tier,
      countdownActive: true,
      countdownSeconds: seconds,
    });
  },

  cancelSOS: () => set({
    countdownActive: false,
    countdownSeconds: 20,
    currentScore: 0,
    severity: 'noise',
    detectedAt: null,
  }),

  confirmSOS: () => set({
    countdownActive: false,
  }),

  tickCountdown: () => {
    const { countdownSeconds } = get();
    if (countdownSeconds <= 0) return;
    set({ countdownSeconds: countdownSeconds - 1 });
  },

  resetCrash: () => set({
    currentScore: 0,
    detectedAt: null,
    severity: 'noise',
    countdownActive: false,
    countdownSeconds: 20,
  }),
}));

// ─── SOS ACTIVE STORE ─────────────────────────────────────────────────────────
interface SOSStore {
  activeIncident: Incident | null;
  dispatchStatus: DispatchStatus[];
  nearbyServices: EmergencyService[];
  isSynced: boolean;
  offlineQueueCount: number;

  setActiveIncident: (incident: Incident | null) => void;
  updateDispatchStatus: (status: DispatchStatus) => void;
  setNearbyServices: (services: EmergencyService[]) => void;
  setSynced: (synced: boolean) => void;
  setOfflineQueueCount: (count: number) => void;
  resolveIncident: () => void;
}

export const useSOSStore = create<SOSStore>((set) => ({
  activeIncident: null,
  dispatchStatus: [],
  nearbyServices: [],
  isSynced: true,
  offlineQueueCount: 0,

  setActiveIncident: (incident) => set({ activeIncident: incident }),
  updateDispatchStatus: (status) =>
    set((state) => ({
      dispatchStatus: [...state.dispatchStatus.filter(
        (s) => !(s.channel === status.channel && s.recipient === status.recipient)
      ), status],
    })),
  setNearbyServices: (services) => set({ nearbyServices: services }),
  setSynced: (synced) => set({ isSynced: synced }),
  setOfflineQueueCount: (count) => set({ offlineQueueCount: count }),
  resolveIncident: () => set({ activeIncident: null, dispatchStatus: [] }),
}));

// ─── PROFILE STORE ────────────────────────────────────────────────────────────
interface ProfileStore {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  medicalProfile: MedicalProfile | null;
  emergencyContacts: EmergencyContact[];
  vehicles: Vehicle[];
  isAuthenticated: boolean;

  setUser: (user: User | null) => void;
  setTokens: (access: string, refresh: string) => Promise<void>;
  setMedicalProfile: (profile: MedicalProfile) => void;
  setEmergencyContacts: (contacts: EmergencyContact[]) => void;
  setVehicles: (vehicles: Vehicle[]) => void;
  logout: () => Promise<void>;
  /** Nuclear logout — clears ALL stored data including profile, contacts, vehicles. */
  clearAllAuthData: () => Promise<void>;
  loadFromStorage: () => Promise<void>;
}

export const useProfileStore = create<ProfileStore>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  medicalProfile: null,
  emergencyContacts: [],
  vehicles: [],
  isAuthenticated: false,

  setUser: (user) => set({ user, isAuthenticated: !!user }),

  setTokens: async (access, refresh) => {
    set({ accessToken: access, refreshToken: refresh });
    await AsyncStorage.setItem('access_token', access);
    await AsyncStorage.setItem('refresh_token', refresh);
  },

  setMedicalProfile: (profile) => {
    set({ medicalProfile: profile });
    AsyncStorage.setItem('medical_profile', JSON.stringify(profile));
  },

  setEmergencyContacts: (contacts) => {
    set({ emergencyContacts: contacts });
    AsyncStorage.setItem('emergency_contacts', JSON.stringify(contacts));
  },

  setVehicles: (vehicles) => {
    set({ vehicles });
    AsyncStorage.setItem('vehicles', JSON.stringify(vehicles));
  },

  logout: async () => {
    await AsyncStorage.multiRemove(['access_token', 'refresh_token']);
    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
    });
  },

  clearAllAuthData: async () => {
    // Nuclear logout: wipe ALL locally stored data
    await AsyncStorage.multiRemove([
      'access_token',
      'refresh_token',
      'medical_profile',
      'emergency_contacts',
      'vehicles',
    ]);
    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      medicalProfile: null,
      emergencyContacts: [],
      vehicles: [],
      isAuthenticated: false,
    });
  },

  loadFromStorage: async () => {
    const keys = ['access_token', 'refresh_token', 'medical_profile', 'emergency_contacts', 'vehicles'] as const;
    const pairs = await AsyncStorage.multiGet([...keys]);
    const values = Object.fromEntries(pairs) as Record<string, string | null>;

    const access = values['access_token'];
    const refresh = values['refresh_token'];
    const medical = values['medical_profile'];
    const contacts = values['emergency_contacts'];
    const vehicles = values['vehicles'];

    const updates: Partial<ProfileStore> = {};
    if (access) { updates.accessToken = access; updates.isAuthenticated = true; }
    if (refresh) updates.refreshToken = refresh;
    if (medical) updates.medicalProfile = JSON.parse(medical);
    if (contacts) updates.emergencyContacts = JSON.parse(contacts);
    if (vehicles) updates.vehicles = JSON.parse(vehicles);

    set(updates);
  },
}));

// ─── SETTINGS STORE ───────────────────────────────────────────────────────────
interface SettingsStore extends AppSettings {
  updateSettings: (settings: Partial<AppSettings>) => void;
}

export const useSettingsStore = create<SettingsStore>((set) => ({
  auto_detect_crashes: true,
  sensitivity: 'medium',
  auto_dial_emergency: false,
  countdown_seconds: 20,
  voice_sos_language: 'en',
  telemetry_sharing: false,
  offline_cache_radius_km: 100,

  updateSettings: (settings) => set(settings),
}));

// ─── SERVICES STORE ───────────────────────────────────────────────────────────
interface ServicesStore {
  cachedServices: EmergencyService[];
  cacheTimestamp: number | null;
  isOnline: boolean;
  hazards: Hazard[];

  setCachedServices: (services: EmergencyService[]) => void;
  setOnline: (online: boolean) => void;
  setHazards: (hazards: Hazard[]) => void;
  isCacheValid: () => boolean;
}

export const useServicesStore = create<ServicesStore>((set, get) => ({
  cachedServices: [],
  cacheTimestamp: null,
  isOnline: true,
  hazards: [],

  setCachedServices: (services) =>
    set({ cachedServices: services, cacheTimestamp: Date.now() }),

  setOnline: (online) => set({ isOnline: online }),

  setHazards: (hazards) => set({ hazards }),

  isCacheValid: () => {
    const { cacheTimestamp } = get();
    if (!cacheTimestamp) return false;
    const sevenDays = 7 * 24 * 60 * 60 * 1000;
    return Date.now() - cacheTimestamp < sevenDays;
  },
}));
