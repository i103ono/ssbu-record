import test from 'node:test'
import assert from 'node:assert/strict'
import { voiceCandidates, parsePower } from '../src/power.ts'
import { activeSession, begin, changeFighter, finish, record } from '../src/session.ts'
import { validate, emptyData, previous, byOpponent, revise, csv } from '../src/model.ts'
import { migrate } from '../src/storage.ts'

const voice = (...phrases) => phrases.map((transcript) => ({ transcript }))
test('漢数字・混在・かな・小数の万を同じ値にする', () => {
  for (const text of [
    '千五百三十二万五千六百七十八',
    '1千5百32万5千678',
    'いっせんごひゃくさんじゅうにまんごせんろっぴゃくななじゅうはち',
    '１５３２．５６７８万',
    '一五三二五六七八',
  ]) {
    assert.equal(parsePower(text), 15325678, text)
  }
  assert.equal(parsePower('三千三百三十三万八千八百八十八'), 33338888)
  assert.equal(parsePower('九千九百九十九万九千九百九十九'), 99999999)
})
test('音声の分割、再候補と重複の除外', () => {
  assert.deepEqual(
    voiceCandidates([
      voice('聞き取り不能', '戦闘力は千五百三十二万', '1,532万'),
      voice('五千です。', '六千です'),
    ]),
    [15325000, 15326000],
  )
  assert.deepEqual(
    voiceCandidates([voice('いち、ご、さん、に、ご、ゼロ、ゼロ、ゼロ', '1-5-3-2-5-0-0-0')]),
    [15325000],
  )
})
test('文中の無関係な数字や不正な単位を勝手に採用しない', () => {
  for (const text of [
    '千千',
    '1万万',
    '第2試合',
    '1億',
    '100000000',
    '-123',
    '12万ですか',
    '15.5',
    '百千',
    '',
  ]) {
    assert.deepEqual(voiceCandidates([voice(text)]), [])
  }
})
test('旧戦績の使用キャラと相手を統合し前回値・件数・勝敗を維持する', () => {
  const start = { ...emptyData(), favorite: 'ホムラ' }
  const first = finish(record(begin(start, ''), 'ヒカリ', 'win'), '10')
  const latest = finish(
    record(begin({ ...first, favorite: 'ヒカリ' }, '10'), 'ホムラ', 'lose'),
    '15',
  )
  const data = validate(latest)
  assert.equal(data.favorite, 'ホムラ&ヒカリ')
  assert.equal(previous(data, data.favorite), 15)
  assert.equal(data.matches.length, 2)
  assert.ok(data.matches.every((m) => m.myChar === data.favorite && m.enemyChar === data.favorite))
  assert.equal(byOpponent(data.matches)[0].rate, '50%')
  assert.deepEqual(validate(data), data)
  assert.equal(migrate(latest.matches).favorite, data.favorite)
  assert.equal(latest.favorite, 'ヒカリ')
})
test('旧セッションの再開時には連戦終了時モードを維持する', () => {
  const legacy = begin(emptyData(), '100')
  delete legacy.sessions[0].mode
  const data = finish(record(validate(legacy), 'リンク', 'win'), '130')
  assert.equal(data.matches[0].endPower, undefined)
  assert.equal(data.sessions[0].end, 130)
  assert.match(csv(data), /"100","130"/)
})
function add(data, power) {
  const next = record(data, 'リンク', 'win')
  return revise(next, next.matches.at(-1).id, {
    enemyChar: 'リンク',
    result: 'win',
    endPower: power,
  })
}
const first = add(begin(emptyData(), '100', 'match'), 120)
const second = add(first, 150)
const complete = finish(second, '')
test('試合ごとの終了値をCSV・次戦開始値・次回開始値に反映する', () => {
  assert.equal(second.matches[1].startPower, 120)
  assert.equal(previous(complete, 'マリオ'), 150)
  assert.match(csv(complete), /"100","120"/)
  assert.match(csv(complete), /"120","150"/)
  assert.equal(activeSession(changeFighter(second, { name: 'リンク' })).mode, 'match')
})
test('履歴で修正すると次戦の開始値と最後の試合の終了値を再計算する', () => {
  const update = (data, index, n) =>
    revise(data, data.matches[index].id, { enemyChar: 'リンク', result: 'win', endPower: n })
  const edit = update(complete, 0, 135)
  assert.equal(edit.matches[1].startPower, 135)
  assert.equal(previous(update(edit, 1, 180), 'マリオ'), 180)
  const undo = revise(edit, edit.matches[1].id, null)
  assert.equal(previous(undo, 'マリオ'), 135)
  assert.equal(revise(edit, edit.matches[0].id, null).matches[0].startPower, 100)
  assert.equal(complete.matches[1].startPower, 120)
})
test('スキップした試合は空欄のまま残し、次戦に架空の増減を付けない', () => {
  const skipped = record(first, 'ソラ', 'lose')
  const next = add(validate(JSON.parse(JSON.stringify(skipped))), 130)
  assert.equal(next.matches[2].startPower, null)
  assert.match(csv(finish(next, '')), /"120",""/)
  const fixed = revise(next, skipped.matches[1].id, {
    enemyChar: 'ソラ',
    result: 'lose',
    endPower: 110,
  })
  assert.equal(fixed.matches[2].startPower, 110)
})
test('不正なモード・数値を保存しない', () => {
  assert.throws(() => validate({ ...first, sessions: [{ ...first.sessions[0], mode: 'invalid' }] }))
  assert.throws(() => validate({ ...first, matches: [{ ...first.matches[0], endPower: -1 }] }))
})
