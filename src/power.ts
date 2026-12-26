const digitReadings: Record<string, string> = {
  〇: '0',
  零: '0',
  一: '1',
  二: '2',
  三: '3',
  四: '4',
  五: '5',
  六: '6',
  七: '7',
  八: '8',
  九: '9',
  ぜろ: '0',
  れい: '0',
  まる: '0',
  いち: '1',
  に: '2',
  さん: '3',
  よん: '4',
  し: '4',
  ご: '5',
  ろく: '6',
  なな: '7',
  しち: '7',
  はち: '8',
  きゅう: '9',
  く: '9',
  さんびゃく: '3百',
  ろっぴゃく: '6百',
  はっぴゃく: '8百',
  さんぜん: '3千',
  はっせん: '8千',
  いっせん: '1千',
  せん: '千',
  ひゃく: '百',
  じゅう: '十',
  まん: '万',
  てん: '.',
}
const readings = new RegExp(
  Object.keys(digitReadings)
    .sort((a, b) => b.length - a.length)
    .join('|'),
  'g',
)

function normalize(text: string) {
  return text
    .normalize('NFKC')
    .replace(/[\s,、]/g, '')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(readings, (word) => digitReadings[word])
}

// Each side of 万 is a group of at most four places. Reject repeated or reversed units.
function group(text: string) {
  if (/^\d{1,4}$/.test(text)) return Number(text)
  const units = /^(?:(\d?)千)?(?:(\d?)百)?(?:(\d?)十)?(\d{0,3})$/.exec(text)
  if (!units || !text) return NaN
  let total = 0,
    limit = 10000
  for (const [i, place] of [1000, 100, 10].entries()) {
    const n = units[i + 1]
    if (n === undefined) continue
    total += (n === '' ? 1 : Number(n)) * place
    limit = place
  }
  return units[4].length < String(limit).length ? total + Number(units[4]) : NaN
}

export function parsePower(text: string): number | null {
  const digits = normalize(text)
  if (!digits && !text.trim()) return null
  if (/^\d{1,8}$/.test(digits)) return Number(digits)
  const decimal = /^(\d{1,4})\.(\d{1,4})万$/.exec(digits)
  if (decimal) return Number(decimal[1] + decimal[2].padEnd(4, '0'))
  const parts = digits.split('万')
  const value =
    parts.length === 2 ? group(parts[0]) * 10000 + (parts[1] ? group(parts[1]) : 0) : group(digits)
  if (Number.isInteger(value) && value >= 0 && value <= 99999999) return value
  throw new Error('世界戦闘力は8桁以内の数字で入力してください。')
}

type SpeechSegment = ArrayLike<{ transcript: string }>
const MAX_TRANSCRIPTS = 25

export function voiceCandidates(results: ArrayLike<SpeechSegment>) {
  let phrases = ['']
  for (const segment of Array.from(results)) {
    const alternatives = Array.from(segment).map((item) => item.transcript.trim())
    phrases = phrases
      .flatMap((prefix) => alternatives.map((word) => prefix + word))
      .slice(0, MAX_TRANSCRIPTS)
  }
  const numbers = new Set<number>()
  for (const phrase of phrases) {
    const clean = phrase
      .normalize('NFKC')
      .replace(/\s/g, '')
      .replace(/^(?:世界戦闘力|戦闘力|せかいせんとうりょく)(?:は|が|を)?/, '')
      .replace(/[。.!！?？]+$/, '')
      .replace(/(?:です|でした)$/, '')
      .replace(/^約/, '')
      .replace(/^\d+(?:-\d+)+$/, (p) => p.replaceAll('-', ''))
    try {
      const value = parsePower(clean)
      if (value !== null) numbers.add(value)
    } catch {
      // A lower-ranked transcript may still be valid.
      continue
    }
  }
  return [...numbers].slice(0, 5)
}
