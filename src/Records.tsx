import { useState } from 'react'
import { PowerChart } from './PowerChart.tsx'
import { Icon } from './controls.tsx'
import { byOpponent, csv, format, powerChange, stats, type Data, type Match } from './model.ts'

export function Board({
  matches,
  mode,
}: {
  matches: Match[]
  mode: '今日' | '対戦' | '結果' | '分析'
}) {
  const { wins, losses, rate, best, run, count } = stats(matches)
  const title = { 今日: '今日の戦績', 対戦: '現在の戦績', 結果: '対戦結果', 分析: '通算戦績' }[mode]
  const streak = run > 0 ? run + '連勝中' : Math.abs(run) + '連敗中'
  return (
    <section className="board" aria-label={title} aria-live="polite">
      <div className="row">
        <b>{title}</b>
        {mode === '対戦' && run !== 0 ? (
          <span>{streak}</span>
        ) : mode === '結果' || mode === '分析' ? (
          <span>最大 {best} 連勝</span>
        ) : (
          <span>{count} 試合</span>
        )}
      </div>
      <div className="score">
        <div>
          <strong>{wins}</strong> 勝
        </div>
        <div>
          <strong>{losses}</strong> 敗
        </div>
        <div>
          <small>勝率</small> <strong>{rate}</strong>
        </div>
      </div>
    </section>
  )
}

type MatchListProps = { matches: Match[]; menu: (match: Match) => void }

export function History({ matches, menu }: MatchListProps) {
  return (
    <div className="list">
      {[...matches].reverse().map((m) => (
        <button className="row" key={m.id} onClick={() => menu(m)}>
          <Icon name={m.enemyChar} />
          <span className="fill">
            <small>
              {m.date}　{m.myChar}
            </small>
            <br />対 {m.enemyChar || '未選択'}
            {m.endPower !== undefined && (
              <small className="match-power">
                {m.endPower === null ? '戦闘力 未入力' : '戦闘力 ' + format(m.endPower)}
                {m.startPower !== null &&
                  m.endPower !== null &&
                  '（' + powerChange(m.startPower, String(m.endPower)) + '）'}
              </small>
            )}
          </span>
          <strong className={m.result}>{m.result === 'win' ? '勝利' : '敗北'}</strong>
        </button>
      ))}
    </div>
  )
}

function Opponents({ matches }: { matches: Match[] }) {
  return (
    <>
      <h2>対戦相手別の勝率</h2>
      <div className="list">
        {byOpponent(matches).map((group) => (
          <div className="row" key={group.name}>
            <Icon name={group.name} />
            <div className="fill">
              <b>{group.name || '未選択'}</b>{' '}
              <small>
                {group.wins}勝 {group.losses}敗
              </small>
              <progress aria-label={group.name + '戦の勝率'} value={group.wins} max={group.count} />
            </div>
            <b>{group.rate}</b>
          </div>
        ))}
      </div>
    </>
  )
}

export function Records({
  data,
  menu,
  page,
}: {
  data: Data
  menu: MatchListProps['menu']
  page: '分析' | '履歴'
}) {
  const [filter, setFilter] = useState('')
  const { matches } = data
  const names = [...new Set(matches.map((m) => m.myChar))]
  const filtered = matches.filter((m) => !filter || m.myChar === filter)
  return (
    <>
      <h1>{page === '分析' ? '戦績分析' : '対戦履歴'}</h1>
      <select
        aria-label="使用キャラで絞り込む"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="">すべての使用キャラ</option>
        {names.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
      {!filtered.length ? (
        <p>対戦を記録するとここに表示されます。</p>
      ) : page === '履歴' ? (
        <History matches={filtered} menu={menu} />
      ) : (
        <>
          <Board matches={filtered} mode="分析" />
          <PowerChart data={data} filter={filter} names={names} />
          <Opponents matches={filtered} />
        </>
      )}
    </>
  )
}

function download(data: Data) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([csv(data)], { type: 'text/csv;charset=utf-8' }))
  link.download = 'smash_record.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function Settings({ data, cloud }: { data: Data; cloud: boolean }) {
  return (
    <>
      <h1>設定</h1>
      <h2>戦績の保存先</h2>
      <p>
        {cloud
          ? 'このアカウントに保存します。別の端末で更新したときは、ページを再読み込みすると最新の戦績を確認できます。'
          : 'このブラウザ内に保存します。サイトデータを削除すると戦績も消えるため、定期的に書き出してください。'}
      </p>
      <button disabled={!data.matches.length} onClick={() => download(data)}>
        CSVを書き出す（{format(data.matches.length)} 試合）
      </button>
      <h2>記録を直すには</h2>
      <p>
        履歴で試合を選び「修正」を押してください。1試合ごとのモードでは、スキップした世界戦闘力も後から追加できます。
      </p>
      <h2>世界戦闘力の音声入力</h2>
      <p>
        「千五百三十二万五千」や「いち、ご、さん、に、ご、ぜろ、ぜろ、ぜろ」のように話してください。複数の候補が出た場合は正しい数字を選んでください。音声はブラウザの音声認識サービスで処理されます。
      </p>
    </>
  )
}
