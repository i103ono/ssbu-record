import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyData, previous, revise, validate } from '../src/model.ts'
import { activeSession, begin, changeFighter, finish, record } from '../src/session.ts'
import { migrate } from '../src/storage.ts'
import { powerScale, powerSeries } from '../src/trend.ts'

const values = (data, name = 'マリオ') => powerSeries(data, name).map((p) => p.value)
const play = (data) => record(data, 'ソラ', 'win')

test('連戦中の変更で終了値と次の開始値を別々に保存する', () => {
  const data = play(play(begin(emptyData(), '100')))
  const next = changeFighter(data, { name: 'リンク', end: '125', start: '2,000' })
  assert.equal(previous(next, 'マリオ'), 125)
  assert.equal(activeSession(next).start, 2000)
  assert.equal(activeSession(next).mode, 'session')
  const saved = validate(finish(play(next), '1950'))
  assert.deepEqual(values(saved), [100, 125])
  assert.deepEqual(values(saved, 'リンク'), [2000, 1950])
  assert.equal(powerSeries(saved, 'リンク').at(-1).label, '連戦終了時')
})

test('1試合ごとでは変更時に最終試合の未入力を補い、新キャラの基準値を引き継ぐ', () => {
  const data = play(begin(emptyData(), '100', 'match'))
  const next = changeFighter(data, { name: 'リンク', end: '105', start: '88' })
  assert.equal(next.matches[0].endPower, 105)
  assert.equal(previous(next, 'マリオ'), 105)
  assert.equal(activeSession(next).mode, 'match')
  const back = changeFighter(play(next), { name: 'マリオ', end: '90' })
  assert.equal(back.matches[1].startPower, 88)
  assert.equal(activeSession(back).start, 105)
  assert.deepEqual(values(play(back)), [100, 105])
  assert.deepEqual(values(back, 'リンク'), [88, 90])
})

test('変更時にどちらかの値が不正なら元の連戦も試合も変更しない', () => {
  const data = play(begin(emptyData(), '100', 'match'))
  const before = structuredClone(data)
  for (const [start, end] of [
    ['abc', '110'],
    ['200', '-1'],
  ]) {
    assert.throws(() => changeFighter(data, { name: 'リンク', start, end }))
    assert.deepEqual(data, before)
  }
})

test('試合前でもキャラを変更でき、明示した空欄は前回値で上書きしない', () => {
  const done = finish(play(begin(emptyData(), '100')), '105')
  const other = changeFighter(begin(done, '105'), { name: 'リンク', start: '200' })
  const back = changeFighter(other, { name: 'マリオ', start: '' })
  assert.equal(activeSession(back).start, null)
  assert.deepEqual(values(back, 'リンク'), [])
})

test('スキップした値を除き、履歴の追記・修正・取り消しをグラフに反映する', () => {
  const data = finish(play(play(begin(emptyData(), '', 'match'))), '')
  const [a, b] = data.matches
  assert.deepEqual(values(data), [])
  const set = (source, id, endPower) =>
    revise(source, id, { enemyChar: 'ソラ', result: 'win', endPower })
  const filled = set(data, b.id, 105)
  assert.deepEqual(values(filled), [105])
  const edited = set(set(filled, a.id, 110), b.id, 120)
  assert.deepEqual(values(edited), [110, 120])
  assert.deepEqual(values(revise(edited, b.id, null)), [110])
  assert.deepEqual(values(revise(edited, a.id, null)), [120])
})

test('旧形式の開始値を記録順に読み込み、同じ開始値の連続をまとめる', () => {
  const old = ['100', '100', null, '200'].map((startPower) => ({
    startPower,
    myChar: 'マリオ',
    enemyChar: 'リンク',
    date: '2026-12-27',
    result: 'win',
  }))
  assert.deepEqual(values(migrate(old)), [100, 200])
})

test('0、単一の記録、同値、幅広い値でも目盛りが全点を含む', () => {
  for (const series of [[], [0], [15325000], [100, 100], [99999999, 0, 55], [133, 134]]) {
    const { low, high, ticks } = powerScale(series.map((value) => ({ value })))
    assert.ok(low >= 0 && high > low)
    assert.ok(ticks.length >= 3 && ticks.length <= 6)
    assert.ok(series.every((v) => v >= low && v <= high))
    assert.equal(ticks[0], low)
    assert.equal(ticks.at(-1), high)
  }
})
