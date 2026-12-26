import { getChatGPTUser } from '../../chatgpt-auth'
import { getDb } from '@/db'
import { lookup, saveIfCurrent } from '@/db/journal'
import { emptyData, validate } from '@/src/model'

export const dynamic = 'force-dynamic'

const reply = (status: number, body: unknown = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })

export async function GET() {
  const user = await getChatGPTUser()
  if (!user) return reply(401)
  const row = await lookup(getDb(), user.userId)
  return reply(200, {
    revision: row?.revision ?? 0,
    data: row ? JSON.parse(row.payload) : emptyData(),
  })
}

export async function PUT(request: Request) {
  const user = await getChatGPTUser()
  if (!user) return reply(401)
  if (request.headers.get('content-type') !== 'application/json') return reply(415)
  if (request.headers.get('sec-fetch-site') === 'cross-site') return reply(403)

  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || !('revision' in body) || !('data' in body))
    return reply(400)
  const revision = body.revision
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0)
    return reply(400)
  let payload: string
  try {
    payload = JSON.stringify(validate(body.data))
  } catch {
    return reply(400)
  }
  if (new TextEncoder().encode(payload).length > 1_900_000) return reply(413)

  const saved = await saveIfCurrent(getDb(), user.userId, revision, payload)
  return saved ? reply(200, saved) : reply(409)
}
