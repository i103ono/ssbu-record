import { and, eq } from 'drizzle-orm'
import { records } from './schema.ts'
import type { getDb } from './index.ts'
type Database = ReturnType<typeof getDb>

export function lookup(db: Database, owner: string) {
  return db.select().from(records).where(eq(records.owner, owner)).get()
}

export async function saveIfCurrent(
  db: Database,
  owner: string,
  revision: number,
  payload: string,
) {
  // An outdated device must not overwrite a newer session, including the first write.
  const values = { payload, revision: revision + 1 }
  const returning = { revision: records.revision }
  const changes = await (revision === 0
    ? db
        .insert(records)
        .values({ owner, ...values })
        .onConflictDoNothing()
        .returning(returning)
    : db
        .update(records)
        .set(values)
        .where(and(eq(records.owner, owner), eq(records.revision, revision)))
        .returning(returning))
  return changes[0]
}
