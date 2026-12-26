import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import {
  byOpponent,
  csv,
  emptyData,
  localDate,
  parsePower,
  powerChange,
  previous,
  revise,
  stats,
  validate,
} from '../src/model.ts'
import { activeSession, begin, changeFighter, finish, record } from '../src/session.ts'
import { read, write } from '../src/storage.ts'

function memory() {
  const items = new Map()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  }
}

test('キャラ名と画像は一対一で、86枠で既存のPNGを全て参照できる', () => {
  const list = JSON.parse(readFileSync('characters.json', 'utf8'))
  assert.equal(new Set(list.map((f) => f.name)).size, 86)
  assert.equal(new Set(list.map((f) => f.file)).size, 86)
  const directory = existsSync('icons') ? 'icons' : 'public/icons'
  for (const { file, extension } of list) {
    if (extension === 'svg') {
      const svg = readFileSync(directory + '/' + file + '.svg', 'utf8')
      for (const name of ['homura', 'hikari']) {
        assert.ok(svg.includes(readFileSync(directory + '/' + name + '.png', 'base64')))
      }
      continue
    }
    const bytes = readFileSync(directory + '/' + file + '.png')
    assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a')
  }
})

test('試合前の勝率は未定義、連勝・連敗は0', () => {
  assert.deepEqual(stats([]), { count: 0, wins: 0, losses: 0, run: 0, best: 0, rate: '—' })
})
test('時刻は端末のローカル日付を使う', () => {
  assert.equal(localDate(new Date(2026, 0, 2, 0, 1)), '2026-01-02')
})
test('全角・万・区切り・空欄を受け付け、無効な値は拒否する', () => {
  assert.equal(parsePower('１５，３２０，０００'), 15320000)
  assert.equal(parsePower('1532万500'), 15320500)
  assert.equal(parsePower(''), null)
  for (const text of ['-123', '12.3', '100000000', 'abc']) assert.throws(() => parsePower(text))
})
test('世界戦闘力の増減と未入力を区別する', () => {
  assert.equal(powerChange(15320000, '1537万'), '+50,000')
  assert.equal(powerChange(15320000, '1531万'), '-10,000')
  assert.equal(powerChange(0, '0'), '0')
  assert.equal(powerChange(null, '5000'), '—')
  assert.equal(powerChange(12000, ''), '—')
})
test('対戦の重複開始・相手なし・終了後の記録を防ぐ', () => {
  const data = begin(emptyData(), '')
  assert.throws(() => begin(data, ''))
  assert.throws(() => record(data, '', 'win'))
  assert.throws(() => record(finish(data, ''), 'マリオ', 'win'))
})
test('6試合の勝率、連敗、最大連勝を再計算する', () => {
  const data = ['win', 'win', 'win', 'lose', 'win', 'lose'].reduce(
    (d, result) => record(d, 'カズヤ', result),
    begin(emptyData(), ''),
  )
  assert.deepEqual(stats(data.matches), {
    count: 6,
    wins: 4,
    losses: 2,
    run: -1,
    best: 3,
    rate: '66.7%',
  })
  assert.equal(stats(record(data, 'リンク', 'lose').matches).run, -2)
})
test('誤入力の修正・取り消しで元の履歴を壊さず、相手別に再集計する', () => {
  const data = record(record(begin(emptyData(), ''), 'リンク', 'win'), 'クラウド', 'lose')
  const id = data.matches[1].id
  const fixed = revise(data, id, { enemyChar: 'リンク', result: 'win' })
  assert.equal(stats(fixed.matches).best, 2)
  assert.equal(byOpponent(fixed.matches).length, 1)
  assert.equal(byOpponent(data.matches).length, 2)
  const undone = revise(fixed, id, null)
  assert.equal(undone.matches.length, 1)
  assert.equal(stats(undone.matches).best, 1)
  assert.equal(data.matches[1].result, 'lose')
})
test('キャラを変えると前の試合が残り、戦闘力はキャラ別に復元される', () => {
  const first = finish(begin(emptyData(), '123'), '200')
  const next = record(begin(first, '200'), 'クラウド', 'win')
  const switched = changeFighter(next, { name: 'リンク' })
  assert.equal(activeSession(switched).start, null)
  assert.equal(switched.matches[0].myChar, 'マリオ')
  const last = changeFighter(finish(switched, '300'), { name: 'マリオ' })
  assert.equal(previous(last, 'リンク'), 300)
  assert.equal(previous(last, 'マリオ'), 200)
})
test('旧版の戦績を引き継ぎ、元のキーを変更しない', () => {
  const store = memory()
  const original = JSON.stringify([
    {
      myChar: 'リンク',
      enemyChar: 'ソラ',
      date: '2025-08-24',
      result: 'win',
      startPower: '123456',
    },
  ])
  store.setItem('records', original)
  const before = read(store)
  assert.equal(before.favorite, 'リンク')
  assert.equal(before.matches[0].startPower, 123456)
  write(store, before, begin(before, ''))
  assert.equal(store.getItem('records'), original)
  assert.equal(read(store).matches.length, 1)
})
test('再起動後の復元と、別タブからの上書き防止', () => {
  const store = memory()
  const before = read(store)
  const current = record(begin(before, '12000'), 'カズヤ', 'win')
  write(store, before, current)
  assert.deepEqual(read(store), current)
  assert.throws(() => write(store, before, begin(before, '')), /別のタブ/)
  assert.deepEqual(read(store), current)
})
test('壊れたデータ、不正な勝敗とセッションの重複は拒否する', () => {
  const store = memory()
  store.setItem('ssbu-record:v2', '{')
  assert.throws(() => read(store))
  assert.equal(store.getItem('ssbu-record:v2'), '{')
  const data = begin(emptyData(), '')
  assert.throws(() => validate({ ...data, sessions: [...data.sessions, ...data.sessions] }))
  assert.throws(() => validate(record(data, 'マリオ', 'invalid')))
})
test('CSVは日本語の見出し・開始値・終了値を含み、数式と引用符をエスケープする', () => {
  const data = finish(record(begin(emptyData(), '1200'), '=x,"y"', 'win'), '1500')
  const text = csv(data)
  assert.ok(text.startsWith('\uFEFF日付'))
  assert.ok(text.includes(`"'=x,""y""","勝利","1200","1500"`))
})
