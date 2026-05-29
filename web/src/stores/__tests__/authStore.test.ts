/**
 * Tests for web/src/stores/authStore.ts
 * Validates login/logout state transitions and token management.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { useAuthStore } from '@/stores/authStore'

describe('authStore', () => {
  beforeEach(() => {
    // Reset store to initial state before each test
    useAuthStore.getState().clearAuth()
  })

  it('starts unauthenticated with null tokens', () => {
    const state = useAuthStore.getState()
    expect(state.isAuthenticated).toBe(false)
    expect(state.accessToken).toBeNull()
    expect(state.refreshToken).toBeNull()
    expect(state.user).toBeNull()
  })

  it('setTokens sets tokens and isAuthenticated=true', () => {
    useAuthStore.getState().setTokens('access-123', 'refresh-456')
    const state = useAuthStore.getState()
    expect(state.isAuthenticated).toBe(true)
    expect(state.accessToken).toBe('access-123')
    expect(state.refreshToken).toBe('refresh-456')
  })

  it('setUser stores user profile', () => {
    useAuthStore.getState().setUser({
      user_id: 'USR-001',
      name: 'Test Driver',
      phone: '+919876543210',
      role: 'DRIVER',
    })
    const state = useAuthStore.getState()
    expect(state.user).not.toBeNull()
    expect(state.user!.user_id).toBe('USR-001')
    expect(state.user!.role).toBe('DRIVER')
    expect(state.user!.name).toBe('Test Driver')
  })

  it('clearAuth resets everything', () => {
    // First set some state
    useAuthStore.getState().setTokens('token-a', 'token-r')
    useAuthStore.getState().setUser({
      user_id: 'USR-002',
      role: 'FLEET_MANAGER',
      fleet_id: 'FLEET-01',
    })
    expect(useAuthStore.getState().isAuthenticated).toBe(true)

    // Clear
    useAuthStore.getState().clearAuth()
    const state = useAuthStore.getState()
    expect(state.isAuthenticated).toBe(false)
    expect(state.accessToken).toBeNull()
    expect(state.refreshToken).toBeNull()
    expect(state.user).toBeNull()
  })

  it('login → logout → login cycle works', () => {
    const store = useAuthStore.getState

    // Login
    store().setTokens('tok-1', 'ref-1')
    store().setUser({ user_id: 'U1', role: 'DRIVER' })
    expect(store().isAuthenticated).toBe(true)

    // Logout
    store().clearAuth()
    expect(store().isAuthenticated).toBe(false)

    // Login again with different user
    store().setTokens('tok-2', 'ref-2')
    store().setUser({ user_id: 'U2', role: 'FLEET_MANAGER', fleet_id: 'F1' })
    expect(store().isAuthenticated).toBe(true)
    expect(store().user!.user_id).toBe('U2')
    expect(store().accessToken).toBe('tok-2')
  })

  it('setTokens can be called without setUser', () => {
    useAuthStore.getState().setTokens('access', 'refresh')
    const state = useAuthStore.getState()
    expect(state.isAuthenticated).toBe(true)
    expect(state.user).toBeNull()
  })

  it('FLEET_MANAGER role includes fleet_id', () => {
    useAuthStore.getState().setUser({
      user_id: 'FM-1',
      role: 'FLEET_MANAGER',
      fleet_id: 'FLEET-ABC',
    })
    const user = useAuthStore.getState().user!
    expect(user.role).toBe('FLEET_MANAGER')
    expect(user.fleet_id).toBe('FLEET-ABC')
  })
})
