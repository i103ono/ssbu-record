import { useState } from 'react'
import { Icon } from './controls.tsx'
import { format, powerChange, type Data } from './model.ts'
import { powerSeries, powerScale, type PowerPoint } from './trend.ts'

const left = 82,
  right = 344,
  top = 14,
  bottom = 142
const width = right - left
function Plot({ points }: { points: PowerPoint[] }) {
  const [focus, select] = useState<number>()
  const last = points.length - 1
  const index = Math.min(focus ?? last, last)
  const point = points[index]
  if (!point) return <p>世界戦闘力を記録すると、ここに推移が表示されます。</p>
  const { low, high, ticks } = powerScale(points)
  const x = (i: number) => (last ? left + (width * i) / last : left + width / 2)
  const y = (v: number) => bottom - ((bottom - top) * (v - low)) / (high - low)
  const line = points.map((p, i) => x(i) + ',' + y(p.value)).join(' ')
  const change = powerChange(points[0].value, String(point.value))
  function pick(svg: SVGSVGElement, clientX: number) {
    const box = svg.getBoundingClientRect()
    const offset = ((clientX - box.left) * svg.viewBox.baseVal.width) / box.width
    select(Math.max(0, Math.min(last, Math.round(((offset - left) / width) * last))))
  }
  return (
    <>
      <div className="reading" aria-live="polite">
        <strong>{format(point.value)}</strong>
        {last > 0 && (
          <small>
            初回比 <b>{change}</b>
          </small>
        )}
      </div>
      <svg
        className="plot"
        viewBox="0 0 356 172"
        role="img"
        aria-label={'記録順の世界戦闘力、' + points.length + '件'}
        onPointerDown={(e) => pick(e.currentTarget, e.clientX)}
        onPointerMove={(e) => {
          if (e.buttons === 1) pick(e.currentTarget, e.clientX)
        }}
      >
        <defs>
          <linearGradient id="area" x2="0" y2="1">
            <stop stopColor="var(--blue)" stopOpacity=".19" />
            <stop offset="1" stopColor="var(--blue)" stopOpacity=".015" />
          </linearGradient>
        </defs>
        {ticks.map((n) => (
          <g key={n}>
            <text x={left - 10} y={y(n) + 4} textAnchor="end">
              {format(n)}
            </text>
            <path
              d={'M' + left + ' ' + y(n) + 'H' + right}
              stroke="var(--line)"
              strokeDasharray="3 3"
            />
          </g>
        ))}
        {last > 0 && (
          <>
            <polygon
              points={left + ',' + bottom + ' ' + line + ' ' + right + ',' + bottom}
              fill="url(#area)"
            />
            <polyline
              points={line}
              fill="none"
              stroke="var(--blue)"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <text x={left} y="165">
              初回
            </text>
            <text x={right} y="165" textAnchor="end">
              最新
            </text>
          </>
        )}
        {last < 32 &&
          points.map((p, i) => (
            <circle key={i} cx={x(i)} cy={y(p.value)} r="3" fill="var(--blue)" />
          ))}
        <circle
          cx={x(index)}
          cy={y(point.value)}
          r="6"
          stroke="var(--blue)"
          strokeWidth="3"
          fill="white"
        />
      </svg>
      <div className="row chart-controls">
        <button aria-label="前の記録" disabled={!index} onClick={() => select(index - 1)}>
          前へ
        </button>
        <small>
          {index + 1} / {last + 1}　{point.date}
          <br />
          {point.label}
        </small>
        <button aria-label="次の記録" disabled={index === last} onClick={() => select(index + 1)}>
          次へ
        </button>
      </div>
    </>
  )
}

export function PowerChart({
  data,
  filter,
  names,
}: {
  data: Data
  filter: string
  names: string[]
}) {
  const [chosen, setChosen] = useState(
    names.includes(data.favorite) ? data.favorite : names.at(-1)!,
  )
  const fighter = filter || chosen
  return (
    <section className="trend">
      <h2>世界戦闘力の推移</h2>
      <div className="fighter-name">
        <Icon name={fighter} />
        {!filter && names.length > 1 ? (
          <select
            aria-label="グラフの使用キャラ"
            value={fighter}
            onChange={(e) => setChosen(e.target.value)}
          >
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        ) : (
          fighter
        )}
      </div>
      <Plot key={fighter} points={powerSeries(data, fighter)} />
    </section>
  )
}
