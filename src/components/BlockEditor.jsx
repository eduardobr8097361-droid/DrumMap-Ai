import { ARRANGEMENT_TAGS, DYNAMICS, SECTIONS, formatRange, getDynamics } from '../lib/songMap.js'
import { CloseIcon } from './Icons.jsx'

function SectionChip({ section, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={[
        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[0.72rem] font-medium transition',
        active
          ? 'border-transparent text-[#101418]'
          : 'border-white/10 bg-white/[0.03] text-mist-300 hover:border-white/25 hover:text-mist-100',
      ].join(' ')}
      style={active ? { backgroundColor: section.color } : undefined}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: active ? 'rgba(16,20,24,0.55)' : section.color }}
        aria-hidden="true"
      />
      {section.label}
    </button>
  )
}

function DynamicsChip({ dynamics, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={[
        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[0.72rem] font-medium transition',
        active
          ? 'border-white/25 bg-white/10 text-mist-100'
          : 'border-white/10 bg-white/[0.02] text-mist-300 hover:border-white/20 hover:text-mist-100',
      ].join(' ')}
    >
      <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: dynamics.color }} aria-hidden="true" />
      {dynamics.label}
    </button>
  )
}

function TimeControl({ label, value, onChange, onUsePlayhead, canGrow, canShrink }) {
  return (
    <div className="rounded-lg border border-white/8 bg-white/[0.02] px-2.5 py-2">
      <div className="flex items-center justify-between">
        <span className="panel-label">{label}</span>
        <span className="font-mono text-[0.78rem] tabular-nums text-mist-100">
          {value.toFixed(2)}s
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(-0.5)}
          disabled={!canShrink}
          className="btn h-6 min-w-6 px-1.5 py-0 font-mono text-[0.68rem]"
          aria-label={`${label} menos meio segundo`}
        >
          −0.5
        </button>
        <button
          type="button"
          onClick={() => onChange(0.5)}
          disabled={!canGrow}
          className="btn h-6 min-w-6 px-1.5 py-0 font-mono text-[0.68rem]"
          aria-label={`${label} mais meio segundo`}
        >
          +0.5
        </button>
        <button
          type="button"
          onClick={onUsePlayhead}
          className="btn ml-auto h-6 px-2 py-0 text-[0.66rem]"
        >
          no playhead
        </button>
      </div>
    </div>
  )
}

export default function BlockEditor({
  block,
  index,
  total,
  currentTime,
  onUpdate,
  onDelete,
  onDuplicate,
  onClose,
}) {
  const dynamics = getDynamics(block.dynamics)
  const level = Math.max(0, Math.min(10, Math.round(block.level)))

  const toggleTag = (tagId) => {
    const next = block.tags.includes(tagId)
      ? block.tags.filter((tag) => tag !== tagId)
      : [...block.tags, tagId]
    onUpdate({ tags: next })
  }

  return (
    <div className="mt-3 rounded-xl border border-white/8 bg-studio-900/70 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-mist-100">
            Bloco {index + 1} de {total}
            <span className="ml-2 font-mono text-[0.7rem] font-normal text-mist-400">
              {formatRange(block)}
            </span>
          </p>
          <p className="mt-0.5 text-[0.68rem] text-mist-400">
            Ajuste fino nos tempos, dinâmica e tags de arranjo.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={onDuplicate} className="btn px-2.5 py-1 text-[0.7rem]">
            Duplicar
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="btn border-alert-500/30 px-2.5 py-1 text-[0.7rem] text-alert-500 hover:border-alert-500/60 hover:bg-alert-500/10"
          >
            Excluir
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn h-8 w-8 p-0"
            aria-label="Fechar edição do bloco"
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div>
          <span className="panel-label">Seção</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {SECTIONS.map((section) => (
              <SectionChip
                key={section.id}
                section={section}
                active={block.section === section.id}
                onClick={() => onUpdate({ section: section.id })}
              />
            ))}
          </div>
        </div>

        <div>
          <span className="panel-label">Dinâmica da bateria</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {DYNAMICS.map((item) => (
              <DynamicsChip
                key={item.id}
                dynamics={item}
                active={block.dynamics === item.id}
                onClick={() => onUpdate({ dynamics: item.id })}
              />
            ))}
          </div>

          <div className="mt-3 flex items-center gap-3">
            <span className="panel-label shrink-0">Intensidade</span>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={level}
              onChange={(event) => onUpdate({ level: Number(event.target.value) })}
              className="speed-slider"
              style={{ '--slider-fill': `${level * 10}%` }}
              aria-label="Intensidade da bateria de 0 a 10"
            />
            <span className="w-10 shrink-0 text-right font-mono text-sm font-medium text-vu-300">
              {level}/10
            </span>
          </div>
        </div>

        <div className="lg:col-span-2">
          <span className="panel-label">Tags de arranjo</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ARRANGEMENT_TAGS.map((tag) => {
              const active = block.tags.includes(tag.id)
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(tag.id)}
                  aria-pressed={active}
                  className={[
                    'rounded-full border px-2.5 py-1 text-[0.7rem] transition',
                    active
                      ? 'border-vu-500/60 bg-vu-500/15 text-vu-300'
                      : 'border-white/10 bg-white/[0.02] text-mist-400 hover:border-white/20 hover:text-mist-200',
                  ].join(' ')}
                >
                  {tag.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:col-span-2">
          <TimeControl
            label="Início"
            value={block.start}
            onChange={(delta) => onUpdate({ start: block.start + delta })}
            onUsePlayhead={() => onUpdate({ start: currentTime })}
            canShrink={block.start > 0}
            canGrow={block.start + 0.5 <= block.end - 0.5}
          />
          <TimeControl
            label="Fim"
            value={block.end}
            onChange={(delta) => onUpdate({ end: block.end + delta })}
            onUsePlayhead={() => onUpdate({ end: currentTime })}
            canShrink={block.end - 0.5 >= block.start + 0.5}
            canGrow
          />
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-2.5 py-1.5">
        <span
          className="h-2.5 w-2.5 rounded-sm"
          style={{ backgroundColor: dynamics.color }}
          aria-hidden="true"
        />
        <p className="font-mono text-[0.66rem] text-mist-400">
          {dynamics.label} · intensidade {level}/10
        </p>
      </div>
    </div>
  )
}
