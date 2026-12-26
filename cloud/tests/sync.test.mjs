import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { drizzle } from 'drizzle-orm/d1'
import { lookup, saveIfCurrent } from '../db/journal.ts'

function setup(t) {
  const sqlite = new DatabaseSync(':memory:')
  t.after(() => sqlite.close())
  sqlite.exec(readFileSync('drizzle/0000_lean_captain_cross.sql', 'utf8'))
  return drizzle({
    prepare(sql) {
      const statement = sqlite.prepare(sql)
      return { bind: (...args) => ({ raw: async () => statement.all(...args).map(Object.values) }) }
    },
  })
}
test('端末Aの更新後、端末Bの古い状態では上書きできない', async (t) => {
  const db = setup(t)
  assert.equal(await lookup(db, 'user1'), undefined)
  assert.deepEqual(await saveIfCurrent(db, 'user1', 0, 'first'), { revision: 1 })
  assert.equal(await saveIfCurrent(db, 'user1', 0, 'stale'), undefined)
  assert.deepEqual(await saveIfCurrent(db, 'user1', 1, 'second'), { revision: 2 })
  assert.equal(await saveIfCurrent(db, 'user1', 1, 'old'), undefined)
  assert.equal((await lookup(db, 'user1')).payload, 'second')
})
test('別のアカウントに戦績が混ざらない', async (t) => {
  const db = setup(t)
  await saveIfCurrent(db, 'one', 0, 'a')
  assert.equal(await lookup(db, 'two'), undefined)
  await saveIfCurrent(db, 'two', 0, 'b')
  await saveIfCurrent(db, 'two', 1, 'c')
  assert.equal((await lookup(db, 'one')).payload, 'a')
  assert.equal((await lookup(db, 'two')).payload, 'c')
})
