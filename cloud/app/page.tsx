'use client'
import { useEffect, useState } from 'react'
import { App } from '@/src/App'
import { validate, type Data } from '@/src/model'
import { read, write } from '@/src/storage'

type Journal = {
  initial: Data
  cloud: boolean
  persist: (before: Data, after: Data) => void | Promise<void>
}

async function openJournal(): Promise<Journal> {
  const response = await fetch('/api/records', {
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  })
  if (process.env.NODE_ENV === 'development' && response.status === 401) {
    return {
      initial: read(localStorage),
      cloud: false,
      persist: (before, after) => write(localStorage, before, after),
    }
  }
  if (!response.ok)
    throw new Error('戦績を取得できません。ログイン状態と通信環境を確認してください。')
  const state = (await response.json()) as { revision: number; data: unknown }
  let revision = state.revision
  return {
    initial: validate(state.data),
    cloud: true,
    async persist(_, data) {
      const saved = await fetch('/api/records', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision, data }),
        signal: AbortSignal.timeout(12000),
      }).catch(() => null)
      if (saved?.status === 409)
        throw new Error('別の端末で更新されています。ページを再読み込みしてください。')
      if (saved?.status === 413)
        throw new Error('保存上限に達しました。設定からCSVを書き出してください。')
      if (!saved?.ok)
        throw new Error('保存を確認できません。通信状態を確認し、再読み込みしてください。')
      revision++
    },
  }
}

export default function Page() {
  const [journal, setJournal] = useState<Journal>()
  const [error, setError] = useState('')
  useEffect(() => {
    let ignore = false
    openJournal()
      .then((value) => {
        if (!ignore) setJournal(value)
      })
      .catch(() => {
        if (!ignore) setError('戦績を取得できません。ログイン状態と通信環境を確認してください。')
      })
    return () => {
      ignore = true
    }
  }, [])
  if (journal) return <App {...journal} />
  return (
    <main className="stack screen">
      {error ? (
        <>
          <p role="alert">{error}</p>
          <button onClick={() => location.reload()}>再読み込み</button>
        </>
      ) : (
        <p>戦績を読み込み中…</p>
      )}
    </main>
  )
}
