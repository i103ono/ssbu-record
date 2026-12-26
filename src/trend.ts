import type { Data } from './model.ts'

export type PowerPoint = { value: number; date: string; label: string }

// A session start is copied onto every standard-mode match. Plot it only once.
export function powerSeries(data: Data, fighter: string): PowerPoint[] {
  const sessions = new Map(data.sessions.map((s) => [s.id, s]))
  const matches = data.matches.filter((m) => m.myChar === fighter)
  const points: PowerPoint[] = []
  for (const [i, match] of matches.entries()) {
    const session = sessions.get(match.session)
    const isFirst = !session || matches[i - 1]?.session !== match.session
    const start = session ? session.start : match.startPower
    if (isFirst && start !== null && points.at(-1)?.value !== start) {
      points.push({ value: start, date: match.date, label: '開始時' })
    }
    if (match.endPower != null) {
      points.push({
        value: match.endPower,
        date: match.date,
        label: '対 ' + match.enemyChar + '・' + (match.result === 'win' ? '勝利' : '敗北'),
      })
    }
    const isLast = matches[i + 1]?.session !== match.session
    if (isLast && session?.finished && session.mode !== 'match' && session.end !== null) {
      points.push({ value: session.end, date: match.date, label: '連戦終了時' })
    }
  }
  return points
}

export function powerScale(points: PowerPoint[]) {
  const min = points.reduce((v, p) => Math.min(v, p.value), points[0]?.value ?? 0)
  const max = points.reduce((v, p) => Math.max(v, p.value), 0)
  const raw = Math.max(1, (max - min) / 3)
  const unit = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 5, 10].find((n) => n * unit >= raw) ?? 10) * unit
  const low = Math.max(0, Math.floor(min / step) * step - (max === min ? step : 0))
  const high = Math.max(low + step * 2, Math.ceil(max / step) * step)
  return {
    low,
    high,
    ticks: Array.from({ length: 1 + (high - low) / step }, (_, i) => low + i * step),
  }
}
