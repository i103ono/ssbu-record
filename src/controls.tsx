import { useEffect, useRef, useState, type ReactNode } from 'react'
import characters from '../characters.json'
import { type Result } from './model.ts'

export const fighters = characters
const icons = new Map(
  fighters.map((f) => [f.name, './icons/' + f.file + '.' + (f.extension ?? 'png')]),
)
const BANNER_MS = 5000
const HOLD_MS = 550
const RECENT_LIMIT = 5
const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s/g, '')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))

export function Icon({ name }: { name: string }) {
  const path = icons.get(name)
  return path && <img width="40" height="40" alt="" src={path} />
}

export function Picker({
  value,
  select,
  recent = [],
}: {
  value: string
  select: (v: string) => void
  recent?: string[]
}) {
  const [query, setQuery] = useState('')
  const order = [...new Set(recent)].slice(0, RECENT_LIMIT)
  const term = normalize(query)
  const list = fighters.filter((f) =>
    [f.name, f.yomi, f.romaji, f.file, f.alias].some((t) => normalize(t || '').includes(term)),
  )
  const rank = (name: string) => (order.includes(name) ? order.indexOf(name) : order.length)
  list.sort((a, b) => rank(a.name) - rank(b.name))
  const grid = useRef<HTMLDivElement>(null)
  return (
    <>
      <input
        type="search"
        placeholder="キャラ名で検索"
        aria-label="キャラ名で検索"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          grid.current?.scrollTo(0, 0)
        }}
      />
      <div className="grid" ref={grid}>
        {list.map((f) => (
          <button
            key={f.file}
            aria-pressed={value === f.name}
            onClick={() => {
              select(f.name)
              setQuery('')
              grid.current?.scrollTo(0, 0)
            }}
          >
            <Icon name={f.name} />
            <span>{f.name}</span>
          </button>
        ))}
        {!list.length && <small>該当するキャラがいません</small>}
      </div>
    </>
  )
}

export function Results({
  choose,
  selected,
  disabled = false,
}: {
  choose: (result: Result) => void
  selected?: Result
  disabled?: boolean
}) {
  return (
    <div className="row results">
      {(['win', 'lose'] as const).map((r) => (
        <button
          key={r}
          disabled={disabled}
          aria-pressed={selected ? selected === r : undefined}
          className={(selected ?? 'win') === r ? 'primary' : ''}
          onClick={() => choose(r)}
        >
          {r === 'win' ? '勝利' : '敗北'}
        </button>
      ))}
    </div>
  )
}

export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <div className="stack">
        <div className="row">
          <h2>{title}</h2>
          <button onClick={close}>閉じる</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Saved({ open, dismiss }: { open: () => void; dismiss: () => void }) {
  const hold = useRef<number>(0)
  const clear = () => window.clearTimeout(hold.current)
  useEffect(() => {
    const id = window.setTimeout(dismiss, BANNER_MS)
    return () => {
      window.clearTimeout(id)
      clear()
    }
  }, [dismiss])
  return (
    <button
      className="banner"
      aria-label="保存しました。長押しまたは右クリックで修正・記録取り消し"
      onContextMenu={(e) => {
        e.preventDefault()
        clear()
        open()
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        clear()
        hold.current = window.setTimeout(open, HOLD_MS)
      }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onPointerCancel={clear}
      onClick={open}
    >
      <span role="status">保存しました。</span>
      <span>修正・取り消し</span>
    </button>
  )
}
