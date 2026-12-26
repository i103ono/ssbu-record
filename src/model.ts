import { parsePower } from './power.ts'
export { parsePower }
export type PowerMode = 'session' | 'match'
export type Result = 'win' | 'lose'
export type Match = {
  id: string
  date: string
  myChar: string
  enemyChar: string
  result: Result
  session: string
  startPower: number | null
  // Absent for standard mode, null if the user skipped input.
  endPower?: number | null
}
export type Session = {
  id: string
  myChar: string
  start: number | null
  end: number | null
  finished: boolean
  mode?: PowerMode
}
export type Data = { matches: Match[]; sessions: Session[]; favorite: string }

export function localDate(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}

export function stats(matches: Match[]) {
  let wins = 0,
    run = 0,
    best = 0
  for (const m of matches) {
    if (m.result === 'win') {
      wins++
      run = Math.max(0, run) + 1
      best = Math.max(best, run)
    } else run = Math.min(0, run) - 1
  }
  const count = matches.length
  return {
    count,
    wins,
    losses: count - wins,
    run,
    best,
    rate: count ? +((100 * wins) / count).toFixed(1) + '%' : '—',
  }
}

export function previous(data: Data, name: string) {
  return (
    data.sessions.findLast((s) => s.myChar === name && s.finished && s.end !== null)?.end ?? null
  )
}

export type MatchChange = Pick<Match, 'enemyChar' | 'result' | 'endPower'> | null

export function revise(data: Data, id: string, change: MatchChange) {
  const match = data.matches.find((m) => m.id === id)
  if (!match) throw new Error('対象の試合がありません。')
  const matches = change
    ? data.matches.map((m) => (m.id === id ? { ...m, ...change } : m))
    : data.matches.filter((m) => m.id !== id)
  if (match.endPower === undefined) return { ...data, matches }

  // An edit changes the baseline for the following match, never the next session.
  const session = data.sessions.find((s) => s.id === match.session)
  if (!session) throw new Error('対戦情報が見つかりません。')
  let end: number | null | undefined
  const updated = matches.map((m) => {
    if (m.session !== session.id) return m
    const startPower = end === undefined ? session.start : end
    end = m.endPower ?? null
    return { ...m, startPower }
  })
  const sessions = data.sessions.map((s) =>
    s === session && s.finished ? { ...s, end: end ?? null } : s,
  )
  return { ...data, matches: updated, sessions }
}

export function csv(data: Data) {
  const ends = new Map(data.sessions.map((s) => [s.id, s.end]))
  const rows = data.matches.map((m) => [
    m.date,
    m.myChar,
    m.enemyChar,
    m.result === 'win' ? '勝利' : '敗北',
    m.startPower,
    m.endPower === undefined ? ends.get(m.session) : m.endPower,
    m.session,
  ])
  const quote = (v: unknown) => {
    const value = String(v ?? '')
      .replace(/^[\s]*[=+@-]/, "'$&")
      .replaceAll('"', '""')
    return '"' + value + '"'
  }
  return (
    '\uFEFF日付,使用キャラ,対戦キャラ,勝敗,開始時世界戦闘力,終了時世界戦闘力,セッションID\r\n' +
    rows.map((row) => row.map(quote).join(',')).join('\r\n')
  )
}

export function emptyData(): Data {
  return { favorite: 'マリオ', sessions: [], matches: [] }
}

const validPower = (n: unknown) =>
  n === null || (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 100_000_000)

function isSession(s: Session) {
  return (
    s &&
    typeof s.id === 'string' &&
    typeof s.myChar === 'string' &&
    validPower(s.start) &&
    validPower(s.end) &&
    typeof s.finished === 'boolean' &&
    (s.mode === undefined || s.mode === 'session' || s.mode === 'match')
  )
}

function isMatch(m: Match) {
  return (
    m &&
    typeof m.id === 'string' &&
    typeof m.myChar === 'string' &&
    typeof m.enemyChar === 'string' &&
    typeof m.date === 'string' &&
    typeof m.session === 'string' &&
    validPower(m.startPower) &&
    (m.endPower === undefined || validPower(m.endPower)) &&
    ['win', 'lose'].includes(m.result)
  )
}

export function validate(value: unknown): Data {
  const data = value as Data
  if (
    !data ||
    typeof data.favorite !== 'string' ||
    !Array.isArray(data.matches) ||
    !data.matches.every(isMatch) ||
    !Array.isArray(data.sessions) ||
    !data.sessions.every(isSession) ||
    data.sessions.filter((s) => !s.finished).length > 1 ||
    new Set(data.matches.map((m) => m.id)).size !== data.matches.length ||
    new Set(data.sessions.map((s) => s.id)).size !== data.sessions.length
  )
    throw new Error('保存形式が不正です。')
  return mergeFighters(data)
}

const duo = 'ホムラ&ヒカリ'
const canonical = (name: string) =>
  ['ホムラ', 'ヒカリ', 'ホムラ＆ヒカリ'].includes(name) ? duo : name

export function mergeFighters(data: Data): Data {
  return {
    ...data,
    favorite: canonical(data.favorite),
    sessions: data.sessions.map((s) => ({ ...s, myChar: canonical(s.myChar) })),
    matches: data.matches.map((m) => ({
      ...m,
      myChar: canonical(m.myChar),
      enemyChar: canonical(m.enemyChar),
    })),
  }
}

export const format = (n: number | null) => n?.toLocaleString('ja-JP') ?? ''

export function powerChange(start: number | null, text: string) {
  if (start === null) return '—'
  try {
    const end = parsePower(text)
    if (end === null) return '—'
    return (end > start ? '+' : '') + format(end - start)
  } catch {
    return '—'
  }
}

export function byOpponent(matches: Match[]) {
  const groups = new Map<string, Match[]>()
  for (const match of matches) {
    const group = groups.get(match.enemyChar) ?? []
    group.push(match)
    groups.set(match.enemyChar, group)
  }
  return [...groups]
    .map(([name, group]) => ({ name, ...stats(group) }))
    .sort((a, b) => b.count - a.count)
}
