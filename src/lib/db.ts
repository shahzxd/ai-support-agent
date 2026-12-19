import { Pool } from "pg";
import { initSchema, seed, type Db } from "./store";

const globalForDb = globalThis as unknown as { pool?: Pool; ready?: Promise<void> };

function pool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  globalForDb.pool ??= new Pool({ connectionString: process.env.DATABASE_URL });
  return globalForDb.pool;
}

/** Returns a ready database: creates tables and loads demo data on first use. */
export async function getDb(): Promise<Db> {
  const db = pool();
  globalForDb.ready ??= initSchema(db)
    .then(() => seed(db))
    .catch((e) => {
      globalForDb.ready = undefined;
      throw e;
    });
  await globalForDb.ready;
  return db;
}
