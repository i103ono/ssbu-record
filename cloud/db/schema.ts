import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const records = sqliteTable('records', {
  owner: text('owner').primaryKey(),
  revision: integer('revision').notNull(),
  payload: text('payload').notNull(),
})
