import { mergeFighters, validate, type Match, type Data } from './model.ts'

export function migrate(old: unknown): Data {
  if (!Array.isArray(old)) throw new Error('旧データの形式を確認してください。')
  const matches: Match[] = []
  old.forEach((row, i) => {
    if (
      !row ||
      !['win', 'lose'].includes(row.result) ||
      typeof row.myChar !== 'string' ||
      typeof row.enemyChar !== 'string' ||
      typeof row.date !== 'string'
    )
      return
    matches.push({
      id: 'old-' + i,
      session: 'legacy',
      date: row.date,
      myChar: row.myChar,
      enemyChar: row.enemyChar,
      result: row.result,
      startPower: /^\d{1,8}$/.test(row.startPower) ? Number(row.startPower) : null,
    })
  })
  return mergeFighters({ matches, sessions: [], favorite: matches.at(-1)?.myChar || 'マリオ' })
}

const key = 'ssbu-record:v2'
export function read(storage: Storage): Data {
  const raw = storage.getItem(key)
  if (raw === null) return migrate(JSON.parse(storage.getItem('records') ?? '[]'))
  return validate(JSON.parse(raw))
}

export function write(storage: Storage, before: Data, after: Data) {
  if (JSON.stringify(read(storage)) !== JSON.stringify(before))
    throw new Error('別のタブで更新されました。再読み込みしてください。')
  storage.setItem(key, JSON.stringify(after))
}
