import { useState } from 'react'
import { Icon, Modal, Picker } from './controls.tsx'
import { Power } from './Power.tsx'
import { format, previous, type Data } from './model.ts'
import { activeSession, type FighterChange } from './session.ts'

type Props = {
  data: Data
  close: () => void
  confirm: (change: FighterChange) => void
  error: string
  endDraft: string
}

export function FighterDialog({ data, close, confirm, error, endDraft }: Props) {
  const current = activeSession(data)
  const last = current && data.matches.findLast((m) => m.session === current.id)
  const [next, setNext] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState(
    current?.mode === 'match' ? format(last?.endPower ?? null) : endDraft,
  )

  function select(name: string) {
    if (name === data.favorite) return close()
    if (!current) return confirm({ name })
    setNext(name)
    setStart(format(previous(data, name)))
  }

  return (
    <Modal title={next ? '世界戦闘力を確認' : '使用キャラを変更'} close={close}>
      {next && current ? (
        <>
          {last && (
            <div className="stack field">
              <div className="fighter-name">
                <Icon name={current.myChar} />
                {current.myChar}
              </div>
              <Power
                label={current.mode === 'match' ? '最終試合後' : '終了時'}
                value={end}
                set={setEnd}
              />
            </div>
          )}
          <div className="stack field">
            <div className="fighter-name">
              <Icon name={next} />
              {next}
            </div>
            <Power label="開始時" value={start} set={setStart} />
          </div>
          <small>変更前の戦績は履歴に残ります。入力モードはそのまま引き継ぎます。</small>
          <div className="row equal">
            <button onClick={() => setNext('')}>選び直す</button>
            <button
              className="primary"
              onClick={() => confirm({ name: next, start, end: last ? end : '' })}
            >
              変更して続ける
            </button>
          </div>
        </>
      ) : (
        <Picker value={data.favorite} select={select} />
      )}
      {error && <div role="alert">{error}</div>}
    </Modal>
  )
}
