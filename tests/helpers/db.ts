import { newDb } from "pg-mem";
import { initSchema, seed, type Db } from "@/lib/store";

/** In-memory Postgres (pg-mem) with the real schema and demo data loaded. */
export async function createTestDb(): Promise<Db> {
  const { Pool } = newDb().adapters.createPg();
  const db = new Pool() as unknown as Db;
  await initSchema(db);
  await seed(db);
  return db;
}
