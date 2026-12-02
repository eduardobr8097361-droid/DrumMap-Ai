import { formatClock } from '../lib/format.js'

const STEPS = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600]

function chooseStep(pxPerSec) {
  if (!pxPerSec) return 0
  return STEPS.find((step) => step * pxPerSec >= 72) ?? 900
}

export default function WaveRuler({ duration, pxPerSec, stripRef }) {
  const step = chooseStep(pxPerSec)
  if (!duration || !step) return <div className="h-6" aria-hidden="true" />

  const width = duration * pxPerSec
  const ticks = []
  for (let time = 0; time <= duration + 1e-6; time += step) {
    ticks.push(Math.round(time * 1000) / 1000)
  }
  const minorStep = step / 5
  const minors = []
  for (let time = 0; time <= duration + 1e-6; time += minorStep) {
    minors.push(Math.round(time * 1000) / 1000)
  }
  const decimals = step < 1 ? 1 : 0

  return (
    <div className="relative h-6 select-none overflow-hidden" aria-hidden="true">
      <div
        ref={stripRef}
        className="absolute inset-y-0 left-0 will-change-transform"
        style={{ width: `${width}px` }}
      >
        {minors.map((time) => (
          <span
            key={`m-${time}`}
            className="absolute bottom-0 h-1.5 w-px bg-white/10"
            style={{ left: `${time * pxPerSec}px` }}
          />
        ))}
        {ticks.map((time) => (
          <div
            key={`t-${time}`}
            className="absolute inset-y-0"
            style={{ left: `${time * pxPerSec}px` }}
          >
            <span className="absolute bottom-0 h-2.5 w-px bg-white/25" />
            <span className="absolute left-1.5 top-0 font-mono text-[10px] leading-none text-mist-400">
              {formatClock(time, decimals)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
