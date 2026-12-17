import Dexie, { type Table } from "dexie";

import type {
  Answer,
  Category,
  GameActionRecord,
  GameRecord,
  GameRoundRecord,
  MemberAnswerRecord,
  Question,
  TeamMemberRecord,
  TeamQuestionRecord,
  TeamRecord,
  TieBreakerRecord,
} from "@/types";

import { DB_VERSION, STORE_SCHEMA, V1_STORE_SCHEMA } from "./migrations";

export const DB_NAME = "family100";
export const SEED_META_KEY = "seeded";

export interface MetaRecord {
  key: string;
  value: string;
}

export class Family100Database extends Dexie {
  categories!: Table<Category, string>;
  questions!: Table<Question, string>;
  answers!: Table<Answer, string>;
  games!: Table<GameRecord, string>;
  gameRounds!: Table<GameRoundRecord, string>;
  gameActions!: Table<GameActionRecord, string>;
  teams!: Table<TeamRecord, string>;
  teamMembers!: Table<TeamMemberRecord, string>;
  teamQuestions!: Table<TeamQuestionRecord, string>;
  memberAnswers!: Table<MemberAnswerRecord, string>;
  tieBreakers!: Table<TieBreakerRecord, string>;
  meta!: Table<MetaRecord, string>;

  constructor(name: string = DB_NAME) {
    super(name);

    // Keep v1 declared so browsers that already opened the DB can upgrade in place.
    this.version(1).stores(V1_STORE_SCHEMA);

    this.version(DB_VERSION)
      .stores(STORE_SCHEMA)
      .upgrade(async (tx) => {
        // B2: wipe gameplay history on migrate; preserve question bank.
        await Promise.all([
          tx.table("games").clear(),
          tx.table("gameRounds").clear(),
          tx.table("gameActions").clear(),
        ]);
        // New competition tables are empty after creation.
        for (const tableName of [
          "teams",
          "teamMembers",
          "teamQuestions",
          "memberAnswers",
          "tieBreakers",
        ] as const) {
          try {
            await tx.table(tableName).clear();
          } catch {
            // Table may be brand-new; ignore.
          }
        }
      });

    // If another tab upgrades or deletes the database, release our connection so
    // it is not blocked permanently.
    this.on("versionchange", () => {
      this.close();
    });
  }
}

export function createDatabase(name: string = DB_NAME): Family100Database {
  return new Family100Database(name);
}
