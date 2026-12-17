/**
 * Version 1 is created together with the database itself. There is no data to
 * transform for a brand-new install, so the initial migration is a no-op. The
 * file exists as the anchor for future data migrations.
 */
export async function migrateToV1(): Promise<void> {
  // Intentionally empty. All tables are created by Dexie from version 1's schema.
}
