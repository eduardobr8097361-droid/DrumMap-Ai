import { BackIcon, ForwardIcon, PauseIcon, PlayIcon, RewindIcon } from './Icons.jsx'
import { SPEED_MAX, SPEED_MIN, SPEED_PRESETS } from '../hooks/useDrumPlayer.js'
import { formatClock, formatSpeed } from '../lib/format.js'

function SkipButton({ label, onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="btn h-10 w-10 p-0" aria-label={label} title={label}>
      {children}
    </button>
  )
}

export default function TransportPanel({
  playing,
  currentTime,
  duration,
  speed,
  ready,
  onTogglePlay,
  onSkip,
  onRestart,
  onSpeed,
}) {
  const fill = ((speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)) * 100

  return (
    <section className="panel flex h-full flex-col gap-4 p-4 sm:p-5">
      <header className="flex items-center justify-between">
        <span className="panel-label">Transporte</span>
        <span className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-mist-400">
          pitch preservado
        </span>
      </header>

      <div className="flex items-baseline gap-2 font-mono">
        <span className="text-3xl font-medium tabular-nums text-mist-100">{formatClock(currentTime)}</span>
        <span className="text-sm text-mist-400">/ {formatClock(duration)}</span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <SkipButton label="Voltar ao início" onClick={onRestart}>
          <RewindIcon />
        </SkipButton>
        <SkipButton label="Voltar 5 segundos" onClick={() => onSkip(-5)}>
          <BackIcon />
        </SkipButton>

        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!ready}
          aria-label={playing ? 'Pausar' : 'Reproduzir'}
          className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-b from-vu-400 to-vu-500 text-[#1a1206] shadow-[0_14px_34px_-14px_rgba(255,178,36,0.9)] transition hover:brightness-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {playing ? <PauseIcon className="h-7 w-7" /> : <PlayIcon className="ml-0.5 h-7 w-7" />}
        </button>

        <SkipButton label="Avançar 5 segundos" onClick={() => onSkip(5)}>
          <ForwardIcon />
        </SkipButton>
        <span className="h-10 w-10" aria-hidden="true" />
      </div>

      <div className="mt-auto">
        <div className="flex items-center justify-between">
          <span className="panel-label">Velocidade</span>
          <span className="font-mono text-sm font-medium text-vu-300">{formatSpeed(speed)}</span>
        </div>

        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {SPEED_PRESETS.map((preset) => {
            const active = Math.abs(preset - speed) < 0.001
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onSpeed(preset)}
                className={[
                  'rounded-lg border px-1 py-1.5 font-mono text-[0.7rem] transition',
                  active
                    ? 'border-vu-500/60 bg-vu-500/15 text-vu-300'
                    : 'border-white/8 bg-white/[0.02] text-mist-300 hover:border-white/20 hover:bg-white/[0.06]',
                ].join(' ')}
              >
                {formatSpeed(preset)}
              </button>
            )
          })}
        </div>

        <input
          type="range"
          min={SPEED_MIN}
          max={SPEED_MAX}
          step={0.05}
          value={speed}
          onChange={(event) => onSpeed(Number(event.target.value))}
          className="speed-slider mt-3"
          style={{ '--slider-fill': `${fill}%` }}
          aria-label="Velocidade de reprodução"
        />
        <div className="mt-1.5 flex justify-between font-mono text-[0.6rem] text-mist-400/80">
          <span>0.5x</span>
          <span>1x</span>
          <span>1.5x</span>
        </div>
      </div>
    </section>
  )
}
