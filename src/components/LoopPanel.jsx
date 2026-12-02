import { CrosshairIcon, LoopIcon } from './Icons.jsx'
import { formatClock } from '../lib/format.js'

function PointButton({ label, value, onClick, tone }) {
  const active = value != null
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'group relative overflow-hidden rounded-xl border px-3 py-2.5 text-left transition',
        active
          ? 'border-vu-500/45 bg-vu-500/10'
          : 'border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.05]',
      ].join(' ')}
    >
      <span
        className={[
          'grid h-6 w-6 place-items-center rounded-md font-mono text-[0.7rem] font-bold',
          active ? 'bg-vu-500 text-[#1a1206]' : 'bg-white/10 text-mist-300',
        ].join(' ')}
        aria-hidden="true"
      >
        {label}
      </span>
      <span className="mt-1.5 block font-mono text-sm tabular-nums text-mist-100">
        {active ? formatClock(value) : '—'}
      </span>
      <span className="mt-0.5 block text-[0.62rem] text-mist-400">
        {active ? 'marcado' : `marcar ${label} aqui`}
      </span>
      <span className={`absolute inset-x-0 bottom-0 h-0.5 ${tone}`} aria-hidden="true" />
    </button>
  )
}

export default function LoopPanel({
  loop,
  selectMode,
  bpm,
  onToggleSelect,
  onSetA,
  onSetB,
  onToggleLoop,
  onClear,
}) {
  const hasSelection = loop.start != null && loop.end != null
  const length = hasSelection ? loop.end - loop.start : 0
  const beats = bpm && length > 0 ? (length * bpm) / 60 : null
  const bars = beats ? beats / 4 : null

  return (
    <section className="panel flex h-full flex-col gap-3.5 p-4 sm:p-5">
      <header className="flex items-center justify-between gap-2">
        <span className="panel-label">Loop A-B</span>
        <button
          type="button"
          onClick={onToggleSelect}
          className={['btn px-2.5 py-1 text-[0.7rem]', selectMode ? 'btn-on' : ''].join(' ')}
          aria-pressed={selectMode}
          title="Arraste sobre a forma de onda para criar o trecho"
        >
          <CrosshairIcon className="h-3.5 w-3.5" />
          {selectMode ? 'Selecionando' : 'Selecionar'}
        </button>
      </header>

      <div className="grid grid-cols-2 gap-2">
        <PointButton label="A" value={loop.start} onClick={onSetA} tone="bg-vu-500/70" />
        <PointButton label="B" value={loop.end} onClick={onSetB} tone="bg-signal-500/70" />
      </div>

      <button
        type="button"
        onClick={onToggleLoop}
        disabled={!hasSelection}
        aria-pressed={loop.enabled}
        className={[
          'btn w-full justify-between px-3 py-2 text-[0.78rem]',
          loop.enabled ? 'btn-on' : '',
        ].join(' ')}
      >
        <span className="flex items-center gap-2">
          <LoopIcon className="h-4 w-4" />
          {loop.enabled ? 'Loop ativo' : 'Loop desligado'}
        </span>
        <span
          className={[
            'relative h-4 w-7 rounded-full transition',
            loop.enabled ? 'bg-vu-500' : 'bg-white/15',
          ].join(' ')}
          aria-hidden="true"
        >
          <span
            className={[
              'absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all',
              loop.enabled ? 'left-3.5' : 'left-0.5',
            ].join(' ')}
          />
        </span>
      </button>

      <div className="flex items-center justify-between gap-2 font-mono text-[0.66rem] text-mist-400">
        <span>
          {hasSelection ? (
            <>
              <span className="text-mist-200">{length.toFixed(2)}s</span>
              {bars != null && <> · ≈ {bars >= 1 ? `${bars.toFixed(1)} compassos` : `${beats.toFixed(1)} tempos`}</>}
            </>
          ) : (
            'Nenhum trecho marcado'
          )}
        </span>
        <button
          type="button"
          onClick={onClear}
          disabled={!hasSelection && loop.start == null}
          className="rounded-md px-1.5 py-0.5 text-[0.66rem] text-mist-400 transition hover:bg-white/5 hover:text-mist-100 disabled:opacity-35"
        >
          Limpar
        </button>
      </div>

      <p className="mt-auto text-[0.66rem] leading-relaxed text-mist-400/90">
        {selectMode
          ? 'Arraste sobre a onda para definir o trecho. Depois volte ao modo navegação.'
          : 'Use A e B na posição atual, ou ative Selecionar para arrastar o trecho na onda.'}
      </p>
    </section>
  )
}
