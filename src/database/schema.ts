import Dexie, { type Table } from "dexie";

import type {
  Answer,
  Category,
  GameActionRecord,
  GameRecord,
  GameRoundRecord,
  Question,
} from "@/types";

import { DB_VERSION, STORE_SCHEMA } from "./migrations";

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
  meta!: Table<MetaRecord, string>;

  constructor(name: string = DB_NAME) {
    super(name);

    this.version(DB_VERSION).stores(STORE_SCHEMA);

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
