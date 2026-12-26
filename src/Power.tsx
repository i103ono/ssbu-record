import { useEffect, useId, useRef, useState } from 'react'
import { format } from './model.ts'
import { parsePower, voiceCandidates } from './power.ts'

type SpeechResults = ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>
type Recognition = {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  continuous: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: (event: { results: SpeechResults }) => void
  onend: () => void
  onerror: (event: { error: string }) => void
}
type Engine = new () => Recognition
const speech = globalThis as typeof globalThis & {
  SpeechRecognition?: Engine
  webkitSpeechRecognition?: Engine
}
const Engine = speech.SpeechRecognition ?? speech.webkitSpeechRecognition
const messages: Record<string, string> = {
  'not-allowed': 'マイクの使用をブラウザで許可してください。',
  'service-not-allowed': 'このブラウザでは音声認識を利用できません。',
  'audio-capture': 'マイクに接続できません。端末の設定を確認してください。',
  'no-speech': '音声が届きませんでした。もう一度お試しください。',
  network: '音声認識に接続できません。通信環境を確認してください。',
}
const retry =
  '数字を認識できませんでした。「せんごひゃくまん」のように話すか、数字を入力してください。'

function useDictation(set: (v: string) => void) {
  const active = useRef<Recognition | null>(null)
  const [listening, setListening] = useState(false)
  const [hint, show] = useState('')
  const [candidates, suggest] = useState<number[]>([])
  useEffect(
    () => () => {
      const mic = active.current
      active.current = null
      mic?.abort()
    },
    [],
  )

  function choose(value: number) {
    set(format(value))
    show('認識した数字をご確認ください。')
  }

  function toggle() {
    if (!Engine) return
    if (active.current) {
      active.current.stop()
      return
    }
    const mic = new Engine()
    active.current = mic
    mic.lang = 'ja-JP'
    mic.maxAlternatives = 5
    mic.interimResults = true
    mic.continuous = false
    let values: number[] = []
    let interim: number[] = []
    let heard = ''
    let final = false
    suggest([])
    setListening(true)
    show('聞き取り中… 例「千五百三十二万五千」')
    mic.onresult = ({ results }) => {
      if (active.current !== mic) return
      heard = Array.from(results, (r) => r[0]?.transcript ?? '').join('')
      final = Array.from(results).every((r) => r.isFinal)
      values = voiceCandidates(results)
      if (!final && values.length) interim = values
      show('聞き取り中… ' + heard)
    }
    function end(message?: string) {
      if (active.current !== mic) return
      active.current = null
      setListening(false)
      if (!values.length && interim.length) {
        values = interim
        final = false
      }
      if (message && !values.length) return show(message)
      if (message) final = false
      if (!values.length) return show((heard ? '「' + heard + '」 ' : '') + retry)
      if (final) choose(values[0])
      else show('聞き取り途中の候補です。正しい数字を選んでください。')
      if (!final || values.length > 1) suggest(values)
    }
    mic.onend = () => end()
    mic.onerror = ({ error }) => end(messages[error] ?? retry)
    try {
      mic.start()
    } catch {
      end('音声入力を開始できません。マイクの設定をご確認ください。')
    }
  }
  return {
    toggle,
    listening,
    hint,
    candidates,
    choose,
    clear: () => {
      show('')
      suggest([])
    },
    show,
  }
}

export function Power({
  label,
  value,
  set,
}: {
  label: string
  value: string
  set: (value: string) => void
}) {
  const id = useId()
  const voice = useDictation(set)
  return (
    <div className="stack field">
      <label htmlFor={id}>{label}の世界戦闘力（任意）</label>
      <div className="row">
        <input
          id={id}
          className="power"
          inputMode="numeric"
          placeholder="未入力"
          value={value}
          readOnly={voice.listening}
          onChange={(e) => {
            set(e.target.value)
            voice.clear()
          }}
          onBlur={() => {
            try {
              set(format(parsePower(value)))
            } catch {
              voice.show('8桁以内の数字を入力してください。')
            }
          }}
        />
        {Engine && (
          <button className="mic" aria-pressed={voice.listening} onClick={voice.toggle}>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <rect x="9" y="2" width="6" height="13" rx="3" />
              <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8" />
            </svg>
            {voice.listening ? '停止' : '音声入力'}
          </button>
        )}
      </div>
      {voice.hint && <small role="status">{voice.hint}</small>}
      {voice.candidates.length > 0 && (
        <div className="choices">
          {voice.candidates.map((n) => (
            <button key={n} aria-pressed={value === format(n)} onClick={() => voice.choose(n)}>
              {format(n)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
