/**
 * Vitest global test setup.
 * Referenced by vite.config.ts → test.setupFiles
 */
import '@testing-library/jest-dom'

// ── Mock window.matchMedia (not available in jsdom) ──────────────────────────
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

// ── Mock import.meta.env defaults for tests ──────────────────────────────────
// Vitest handles import.meta.env natively, but we set defaults here
if (!import.meta.env.VITE_API_BASE_URL) {
  // @ts-expect-error — test env setup
  import.meta.env.VITE_API_BASE_URL = 'http://localhost:8000/v1'
}
if (!import.meta.env.VITE_USE_MOCK_DATA) {
  // @ts-expect-error — test env setup
  import.meta.env.VITE_USE_MOCK_DATA = 'true'
}

// ── Mock localStorage ────────────────────────────────────────────────────────
const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value },
    removeItem: (key: string) => { delete store[key] },
    clear: () => { store = {} },
    get length() { return Object.keys(store).length },
    key: (index: number) => Object.keys(store)[index] ?? null,
  }
})()

Object.defineProperty(window, 'localStorage', { value: localStorageMock })
