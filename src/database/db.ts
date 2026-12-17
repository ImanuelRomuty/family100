import { createDatabase, DB_NAME } from "./schema";

/** Singleton IndexedDB connection used by the browser application. */
export const db = createDatabase(DB_NAME);
