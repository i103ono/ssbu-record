import { useCallback, useRef, useState } from 'react'
import { Icon, Picker, Results, Saved } from './controls.tsx'
import { Power } from './Power.tsx'
import { Board, History, Records, Settings } from './Records.tsx'
import { FighterDialog } from './FighterDialog.tsx'
import { MatchDialog } from './MatchDialog.tsx'
import { Navigation, type Page } from './Navigation.tsx'
import {
  format,
  localDate,
  powerChange,
  previous,
  revise,
  type Data,
  type Match,
  type PowerMode,
} from './model.ts'
import { activeSession, begin, changeFighter, finish, record } from './session.ts'

type Save = (update: (data: Data) => Data, success: (next: Data) => void) => void
type AppProps = {
  initial: Data
  persist: (before: Data, after: Data) => void | Promise<void>
  cloud?: boolean
}

function useRecords({ initial, persist }: AppProps) {
  const [data, setData] = useState(initial)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const lock = useRef(false)

  const save: Save = async (update, success) => {
    if (lock.current) return
    lock.current = true
    setPending(true)
    setError('')
    try {
      const next = update(data)
      await persist(data, next)
      setData(next)
      success(next)
    } catch (problem) {
      const message =
        problem instanceof Error && !(problem instanceof DOMException)
          ? problem.message
          : '保存できませんでした。ブラウザの設定と空き容量を確認してください。'
      setError(message)
    } finally {
      lock.current = false
      setPending(false)
    }
  }
  return { data, save, pending, error, clearError: () => setError('') }
}

type ViewProps = { data: Data; go: (p: Page) => void; save: Save }
type Menu = (m: Match) => void

function Home({
  data,
  go,
  save,
  change,
  menu,
  mode,
  setMode,
}: ViewProps & {
  change: () => void
  menu: Menu
  mode: PowerMode
  setMode: (mode: PowerMode) => void
}) {
  const today = localDate()
  const matches = data.matches.filter((m) => m.date === today)
  const previousEnd = previous(data, data.favorite)
  const [draft, setStart] = useState<string>()
  const start = draft ?? format(previousEnd)
  return (
    <>
      <Board mode="今日" matches={matches} />
      <div className="stack field">
        <h2>使用キャラ</h2>
        <button className="row fighter" onClick={change}>
          <Icon name={data.favorite} />
          <span className="fill">{data.favorite}</span>
          <b>変更</b>
        </button>
      </div>
      {activeSession(data) ? (
        <button className="bottom primary" onClick={() => go('対戦')}>
          対戦を再開
        </button>
      ) : (
        <>
          <fieldset className="mode">
            <legend>世界戦闘力の入力タイミング</legend>
            <div className="row equal">
              {(['session', 'match'] as const).map((option) => (
                <button key={option} aria-pressed={mode === option} onClick={() => setMode(option)}>
                  {option === 'session' ? '連戦終了時' : '1試合ごと'}
                </button>
              ))}
            </div>
          </fieldset>
          <Power label="開始時" value={start} set={setStart} />
          {previousEnd !== null && <small>前回の記録　{format(previousEnd)}</small>}
          {matches.length > 0 && (
            <div className="recent">
              <h2>直近の対戦</h2>
              <History matches={matches.slice(-1)} menu={menu} />
            </div>
          )}
          <button
            className="bottom primary"
            onClick={() =>
              save(
                (d) => begin(d, start, mode),
                () => go('対戦'),
              )
            }
          >
            対戦開始
          </button>
        </>
      )}
    </>
  )
}

function Battle({
  data,
  go,
  save,
  change,
  menu,
  promptPower,
}: ViewProps & { change: () => void; menu: Menu; promptPower: Menu }) {
  const [enemy, setEnemy] = useState('')
  const [savedId, setSavedId] = useState<string>()
  const dismiss = useCallback(() => setSavedId(undefined), [])
  const session = activeSession(data)!
  const matches = data.matches.filter((m) => m.session === session.id)
  const last = matches.at(-1)
  return (
    <>
      <div className="row battle-heading">
        <Icon name={session.myChar} />
        <b className="fill">{session.myChar}</b>
        <button onClick={change}>変更</button>
        <button onClick={() => go('結果')}>対戦終了</button>
      </div>
      <Board mode="対戦" matches={matches} />
      <div className="row opponents">
        <h2 className="fighter-name" aria-live="polite">
          {enemy ? (
            <>
              <Icon name={enemy} />
              <span>{enemy}</span>
            </>
          ) : (
            '対戦相手'
          )}
        </h2>
        <button disabled={!last?.enemyChar} onClick={() => setEnemy(last?.enemyChar ?? '')}>
          前のキャラと再戦
        </button>
      </div>
      <Picker
        key={matches.length}
        value={enemy}
        select={setEnemy}
        recent={matches
          .slice(-20)
          .reverse()
          .map((m) => m.enemyChar)}
      />
      <div className="notice">
        {session.mode === 'match' &&
          (last ? (
            <button
              className="power-status"
              onClick={() => (last.endPower == null ? promptPower(last) : menu(last))}
            >
              <span>直前の試合</span>
              <b>{last.endPower == null ? '戦闘力を追加' : format(last.endPower)}</b>
            </button>
          ) : (
            <small>勝敗を記録すると世界戦闘力を入力できます。</small>
          ))}
        {last && savedId === last.id && (
          <Saved
            key={last.id}
            open={() => {
              dismiss()
              menu(last)
            }}
            dismiss={dismiss}
          />
        )}
      </div>
      <Results
        disabled={!enemy}
        choose={(result) =>
          save(
            (d) => record(d, enemy, result),
            (next) => {
              const latest = next.matches.at(-1)!
              if (session.mode === 'match') promptPower(latest)
              else setSavedId(latest.id)
              setEnemy('')
            },
          )
        }
      />
    </>
  )
}

function Summary({
  data,
  go,
  save,
  end,
  setEnd,
}: ViewProps & { end: string; setEnd: (v: string) => void }) {
  const session = activeSession(data)!
  const matches = data.matches.filter((m) => m.session === session.id)
  const detailed = session.mode === 'match'
  const finalPower = detailed ? format(matches.at(-1)?.endPower ?? null) : end
  return (
    <>
      <div className="row">
        <h1>今回の戦績</h1>
        <Icon name={session.myChar} />
        <b>{session.myChar}</b>
      </div>
      <Board mode="結果" matches={matches} />
      {detailed ? (
        <div className="row">
          <span>最終試合の世界戦闘力</span>
          <b>{finalPower || '未入力'}</b>
        </div>
      ) : (
        <Power label="終了時" value={end} set={setEnd} />
      )}
      <div className="row">
        <span>開始時からの増減</span>
        <b>{powerChange(session.start, finalPower)}</b>
      </div>
      <div className="row bottom equal">
        <button onClick={() => go('分析')}>分析を見る</button>
        <button onClick={() => go('対戦')}>対戦を再開</button>
      </div>
      <button
        className="primary"
        onClick={() =>
          save(
            (d) => finish(d, end),
            () => go('ホーム'),
          )
        }
      >
        保存してホームへ
      </button>
    </>
  )
}

export function App(props: AppProps) {
  const { data, save, pending, error, clearError } = useRecords(props)
  const session = activeSession(data)
  const [page, setPage] = useState<Page>(session ? '対戦' : 'ホーム')
  const [mode, setMode] = useState<PowerMode>(data.sessions.at(-1)?.mode ?? 'session')
  const [popup, setPopup] = useState<'fighter' | { match: Match; step: 'menu' | 'power' } | null>(
    null,
  )
  const [end, setEnd] = useState('')
  function close() {
    if (pending) return
    setPopup(null)
    clearError()
  }
  function go(to: Page) {
    clearError()
    if (to === '対戦') setEnd('')
    setPage(to)
  }
  const shared = { data, go, save }
  const menu = (match: Match) => setPopup({ match, step: 'menu' })
  const controls = { change: () => setPopup('fighter'), menu }
  const warning = error && <div role="alert">{error}</div>
  return (
    <main aria-busy={pending}>
      <section
        key={page}
        inert={pending}
        className={'stack screen ' + (page === '対戦' && session ? 'battle' : '')}
      >
        {!popup && warning}
        {page === 'ホーム' && (
          <>
            <div className="row">
              <h1>対戦の準備</h1>
              <small className="status">
                {props.cloud
                  ? pending
                    ? '同期中…'
                    : error
                      ? '要確認'
                      : '同期済み'
                  : 'この端末に保存'}
              </small>
            </div>
            <Home mode={mode} setMode={setMode} key={data.favorite} {...shared} {...controls} />
          </>
        )}
        {page === '対戦' && session && (
          <Battle
            promptPower={(match) => setPopup({ match, step: 'power' })}
            key={session.id}
            {...shared}
            {...controls}
          />
        )}
        {page === '結果' && session && <Summary {...shared} end={end} setEnd={setEnd} />}
        {(page === '分析' || page === '履歴') && (
          <>
            {session && <button onClick={() => go('結果')}>今回の戦績へ</button>}
            <Records data={data} menu={menu} page={page} />
          </>
        )}
        {page === '設定' && <Settings data={data} cloud={!!props.cloud} />}
      </section>
      <Navigation
        page={page}
        go={(to) => {
          if (!pending) go(to === '対戦' && !session ? 'ホーム' : to)
        }}
      />
      {popup === 'fighter' && (
        <FighterDialog
          data={data}
          close={close}
          error={error}
          endDraft={end}
          confirm={(change) =>
            save(
              (d) => changeFighter(d, change),
              () => {
                if (session) go('対戦')
                close()
              },
            )
          }
        />
      )}
      {popup && popup !== 'fighter' && (
        <MatchDialog
          match={popup.match}
          initialStep={popup.step}
          close={close}
          error={error}
          apply={(change) => save((d) => revise(d, popup.match.id, change), close)}
        />
      )}
      {pending && (
        <span className="saving" role="status">
          保存中…
        </span>
      )}
    </main>
  )
}
