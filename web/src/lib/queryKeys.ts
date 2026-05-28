// TanStack Query key factory — all query keys centralized here
export const queryKeys = {
  // Auth
  auth: {
    all: ['auth'] as const,
  },

  // Profile
  profile: {
    all:     ['profile'] as const,
    me:      () => [...queryKeys.profile.all, 'me'] as const,
    medical: () => [...queryKeys.profile.all, 'medical'] as const,
    qr:      (vehicleId: string) => [...queryKeys.profile.all, 'qr', vehicleId] as const,
    settings: () => [...queryKeys.profile.all, 'settings'] as const,
  },

  // Incidents
  incidents: {
    all:    ['incidents'] as const,
    lists:  () => [...queryKeys.incidents.all, 'list'] as const,
    list:   (filters: Record<string, unknown>) => [...queryKeys.incidents.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.incidents.all, 'detail', id] as const,
    report: (id: string) => [...queryKeys.incidents.all, 'report', id] as const,
  },

  // Analytics
  analytics: {
    all:      ['analytics'] as const,
    personal: (days?: number) => [...queryKeys.analytics.all, 'personal', days] as const,
  },

  // Fleet
  fleet: {
    all:       ['fleet'] as const,
    dashboard: () => [...queryKeys.fleet.all, 'dashboard'] as const,
    incidents: (filters: Record<string, unknown>) => [...queryKeys.fleet.all, 'incidents', filters] as const,
    analytics: (days?: number) => [...queryKeys.fleet.all, 'analytics', days] as const,
  },

  // Services
  services: {
    all:    ['services'] as const,
    nearby: (lat: number, lng: number) => [...queryKeys.services.all, 'nearby', lat, lng] as const,
  },
} as const
