import {
  localDate,
  parsePower,
  previous,
  revise,
  type Data,
  type Match,
  type Result,
  type Session,
  type PowerMode,
} from './model.ts'

export const activeSession = (data: Data) => data.sessions.findLast((s) => !s.finished)

function requireSession(data: Data) {
  const session = activeSession(data)
  if (!session) throw new Error('対戦を開始してください。')
  return session
}

function newId() {
  // On a phone over local HTTP, randomUUID may not be available.
  return crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-')
}

export function begin(data: Data, start: string, mode: PowerMode = 'session'): Data {
  if (activeSession(data)) throw new Error('すでに対戦中です。')
  const session: Session = {
    id: newId(),
    myChar: data.favorite,
    start: parsePower(start),
    end: null,
    finished: false,
    mode,
  }
  return { ...data, sessions: [...data.sessions, session] }
}

export function finish(data: Data, value: string): Data {
  const active = requireSession(data)
  const end =
    active.mode === 'match'
      ? (data.matches.findLast((m) => m.session === active.id)?.endPower ?? null)
      : parsePower(value)
  const sessions = data.sessions.map((s) => (s === active ? { ...s, end, finished: true } : s))
  return { ...data, sessions }
}

export type FighterChange = { name: string; start?: string; end?: string }

export function changeFighter(data: Data, { name, start, end }: FighterChange): Data {
  if (data.favorite === name) return data
  const current = activeSession(data)
  if (!current) return { ...data, favorite: name }
  // Save both sides of the switch together. Invalid input leaves the active session intact.
  let updated = data
  if (current.mode === 'match' && end !== undefined) {
    const last = data.matches.findLast((m) => m.session === current.id)
    if (last)
      updated = revise(data, last.id, {
        enemyChar: last.enemyChar,
        result: last.result,
        endPower: parsePower(end),
      })
  }
  const switched = { ...finish(updated, end ?? ''), favorite: name }
  return begin(switched, start ?? String(previous(switched, name) ?? ''), current.mode)
}

export function record(data: Data, enemyChar: string, result: Result): Data {
  const session = requireSession(data)
  if (!enemyChar) throw new Error('対戦相手を選択してください。')
  const detailed = session.mode === 'match'
  const last = detailed ? data.matches.findLast((m) => m.session === session.id) : undefined
  const match: Match = {
    id: newId(),
    date: localDate(),
    session: session.id,
    startPower: last ? (last.endPower ?? null) : session.start,
    ...(detailed ? { endPower: null } : {}),
    myChar: session.myChar,
    enemyChar,
    result,
  }
  return { ...data, matches: [...data.matches, match] }
}
