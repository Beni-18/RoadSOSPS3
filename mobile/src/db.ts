/**
 * db.ts — SQLite database stub for offline queue and local cache.
 * 
 * The full implementation uses expo-sqlite + Drizzle ORM.
 * This stub provides a no-op db object so the app can run
 * without crashing when the real DB layer is not yet initialized.
 */

// Stub db export — prevents "Cannot find module '../db'" crash.
// Replace with real Drizzle db instance once schema migrations are set up.
export const db = {
  select: () => ({ from: () => ({ where: () => Promise.resolve([]) }) }),
  insert: () => ({ values: () => Promise.resolve() }),
  update: () => ({ set: () => ({ where: () => Promise.resolve() }) }),
  delete: () => ({ where: () => Promise.resolve() }),
};
