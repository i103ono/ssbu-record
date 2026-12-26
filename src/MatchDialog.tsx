import { useState } from 'react'
import { fighters, Modal, Results } from './controls.tsx'
import { Power } from './Power.tsx'
import { format, powerChange, parsePower, type Match, type MatchChange } from './model.ts'

type Step = 'power' | 'menu' | 'edit' | 'remove'

export function MatchDialog({
  match,
  initialStep,
  close,
  apply,
  error,
}: {
  match: Match
  initialStep: 'power' | 'menu'
  close: () => void
  apply: (change: MatchChange) => void
  error: string
}) {
  const [step, setStep] = useState<Step>(initialStep)
  const [enemyChar, setEnemy] = useState(match.enemyChar)
  const [result, setResult] = useState(match.result)
  const [value, setValue] = useState(format(match.endPower ?? null))
  const [invalid, setInvalid] = useState('')
  const perMatch = match.endPower !== undefined
  function submit() {
    if (!perMatch) return apply({ enemyChar, result })
    try {
      apply({ enemyChar, result, endPower: parsePower(value) })
    } catch {
      setInvalid('8桁以内の数字を入力してください。')
    }
  }
  const title = {
    power: '勝敗を保存しました',
    menu: '記録の操作',
    edit: '記録を修正',
    remove: '記録を取り消しますか？',
  }[step]
  return (
    <Modal title={title} close={close}>
      <b>
        {match.myChar} 対 {match.enemyChar || '未選択'}　{match.result === 'win' ? '勝利' : '敗北'}
      </b>
      {step === 'menu' && perMatch && (
        <div className="row">
          <span>試合後の世界戦闘力</span>
          <b>{format(match.endPower ?? null) || '未入力'}</b>
        </div>
      )}
      {step === 'menu' && (
        <div className="row equal">
          <button onClick={() => setStep('remove')}>記録取り消し</button>
          <button className="primary" onClick={() => setStep('edit')}>
            修正
          </button>
        </div>
      )}
      {step === 'remove' && (
        <button className="danger" onClick={() => apply(null)}>
          取り消しを確定
        </button>
      )}
      {step === 'edit' && (
        <>
          <select
            aria-label="対戦キャラ"
            value={enemyChar}
            onChange={(e) => setEnemy(e.target.value)}
          >
            <option value="" disabled>
              対戦キャラを選択
            </option>
            {fighters.map((f) => (
              <option key={f.file}>{f.name}</option>
            ))}
          </select>
          <Results selected={result} choose={setResult} />
        </>
      )}
      {(step === 'edit' || step === 'power') && (
        <>
          {perMatch && (
            <>
              <Power
                label="試合後"
                value={value}
                set={(v) => {
                  setValue(v)
                  setInvalid('')
                }}
              />
              <div className="row">
                <small>この試合の増減</small>
                <b>{powerChange(match.startPower, value)}</b>
              </div>
              {invalid && <div role="alert">{invalid}</div>}
            </>
          )}
          <div className="row equal">
            {step === 'power' && <button onClick={close}>スキップ</button>}
            <button
              className="primary"
              disabled={!enemyChar || (step === 'power' && !value.trim())}
              onClick={submit}
            >
              {step === 'power' ? '戦闘力を保存' : '修正を保存'}
            </button>
          </div>
          {step === 'power' && (
            <button onClick={() => setStep('menu')}>勝敗の修正・取り消し</button>
          )}
        </>
      )}
      {error && <div role="alert">{error}</div>}
    </Modal>
  )
}
