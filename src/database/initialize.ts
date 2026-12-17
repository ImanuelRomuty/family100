import { db } from "@/database/db";
import { SEED_META_KEY } from "@/database/schema";
import { reconcileStoredGames } from "@/database/repositories/games-repository";
import { SEED_VERSION, seedDatabase } from "@/database/seed";

let initialization: Promise<void> | null = null;

async function runInitialization(): Promise<void> {
  await db.open();

  await db.transaction(
    "rw",
    db.meta,
    db.categories,
    db.questions,
    db.answers,
    async () => {
      const marker = await db.meta.get(SEED_META_KEY);
      if (marker?.value === SEED_VERSION) return;

      // Older banks are replaced so a stored sample list cannot linger after
      // the bundled quiz changes. Game history stays because rounds keep
      // immutable snapshots.
      if (marker && marker.value !== SEED_VERSION) {
        await db.categories.clear();
        await db.questions.clear();
        await db.answers.clear();
        await seedDatabase(db);
        await db.meta.put({ key: SEED_META_KEY, value: SEED_VERSION });
        return;
      }

      const [categoryCount, questionCount] = await Promise.all([
        db.categories.count(),
        db.questions.count(),
      ]);

      // Only seed a completely fresh database. A marker prevents re-seeding
      // after the host intentionally deletes all content.
      if (categoryCount === 0 && questionCount === 0) {
        await seedDatabase(db);
      }

      await db.meta.put({ key: SEED_META_KEY, value: SEED_VERSION });
    },
  );

  // Validate on startup and recover active games from their latest undo
  // snapshot when possible.
  const integrity = await reconcileStoredGames(db);
  if (integrity.corrupt.length > 0) {
    console.warn(
      `[Family100] ${integrity.corrupt.length} permainan rusak tidak dapat dipulihkan.`,
      integrity.corrupt,
    );
  }
}

/**
 * Idempotent database bootstrap. Safe to call from React effects.
 */
export function initializeDatabase(): Promise<void> {
  if (!initialization) {
    initialization = runInitialization().catch((error) => {
      initialization = null;
      throw error;
    });
  }
  return initialization;
}

/**
 * Empties every table, restores the bundled sample bank, and leaves the game
 * history empty. Used by Settings → Reset Data.
 */
export async function resetAllData(): Promise<void> {
  await db.open();
  await db.transaction(
    "rw",
    [
      db.categories,
      db.questions,
      db.answers,
      db.games,
      db.gameRounds,
      db.gameActions,
      db.teams,
      db.teamMembers,
      db.teamQuestions,
      db.memberAnswers,
      db.tieBreakers,
      db.meta,
    ],
    async () => {
      await db.categories.clear();
      await db.questions.clear();
      await db.answers.clear();
      await db.games.clear();
      await db.gameRounds.clear();
      await db.gameActions.clear();
      await db.teams.clear();
      await db.teamMembers.clear();
      await db.teamQuestions.clear();
      await db.memberAnswers.clear();
      await db.tieBreakers.clear();
      await db.meta.clear();
      await seedDatabase(db);
      await db.meta.put({ key: SEED_META_KEY, value: SEED_VERSION });
    },
  );
  initialization = Promise.resolve();
}

/** Testing helper: allows a test to force a fresh initialization. */
export function resetInitializationForTests(): void {
  initialization = null;
}
