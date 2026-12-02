import { useCallback, useMemo, useRef, useState } from 'react'
import {
  MIN_BLOCK_LENGTH,
  coverage,
  getDynamics,
  getSection,
  getTag,
  snapStep,
  snapTime,
} from '../lib/songMap.js'
import BlockEditor from './BlockEditor.jsx'
import { CrosshairIcon, DownloadIcon, PlusIcon, TrashIcon } from './Icons.jsx'

function MapBlock({ block, pxPerSec, duration, bpm, isActive, currentTime, selected, onSelect, onUpdate, onSeek }) {
  const section = getSection(block.section)
  const dynamics = getDynamics(block.dynamics)
  const width = Math.max(6, (block.end - block.start) * pxPerSec)
  const level = Math.max(0, Math.min(10, Math.round(block.level)))
  const progress = isActive
    ? Math.min(100, Math.max(0, ((currentTime - block.start) / (block.end - block.start)) * 100))
    : 0

  const beginDrag = (event, mode) => {
    event.stopPropagation()
    if (event.button !== 0 && event.pointerType !== 'touch') return
    event.currentTarget?.setPointerCapture?.(event.pointerId)
    const step = snapStep(bpm)
    const originX = event.clientX
    const origin = { start: block.start, end: block.end }
    let moved = false
    onSelect(block.id)

    const onMove = (ev) => {
      const deltaX = ev.clientX - originX
      if (Math.abs(deltaX) > 3) moved = true
      if (!moved) return
      if (mode === 'move') {
        const length = origin.end - origin.start
        const raw = origin.start + deltaX / pxPerSec
        const start = Math.max(0, Math.min(duration - length, snapTime(raw, step)))
        onUpdate(block.id, { start, end: start + length })
      } else if (mode === 'start') {
        const raw = origin.start + deltaX / pxPerSec
        const start = Math.max(0, Math.min(origin.end - MIN_BLOCK_LENGTH, snapTime(raw, step)))
        onUpdate(block.id, { start })
      } else {
        const raw = origin.end + deltaX / pxPerSec
        const end = Math.max(origin.start + MIN_BLOCK_LENGTH, Math.min(duration, snapTime(raw, step)))
        onUpdate(block.id, { end })
      }
    }

    const onUp = () => {
      event.currentTarget?.releasePointerCapture?.(event.pointerId)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      if (!moved) onSeek(block.start)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  return (
    <div
      data-block
      role="button"
      tabIndex={0}
      aria-label={`${section.label}, ${dynamics.label}, intensidade ${level} de 10`}
      onPointerDown={(event) => beginDrag(event, 'move')}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(block.id)
          onSeek(block.start)
        }
      }}
      className={[
        'group absolute inset-y-1 overflow-hidden rounded-lg border text-left transition-[border-color,background-color,box-shadow]',
        selected
          ? 'border-vu-500/70 bg-vu-500/10 shadow-[0_0_0_1px_rgba(255,178,36,0.35),0_10px_30px_-16px_rgba(255,178,36,0.8)]'
          : isActive
            ? 'border-vu-500/40 bg-white/[0.05]'
            : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]',
      ].join(' ')}
      style={{ left: `${block.start * pxPerSec}px`, width: `${width}px`, cursor: 'grab' }}
    >
      <span
        className="absolute inset-y-0 left-0 w-[3px]"
        style={{ backgroundColor: section.color }}
        aria-hidden="true"
      />
      {isActive && (
        <span
          className="pointer-events-none absolute inset-y-0 left-0 bg-vu-500/15"
          style={{ width: `${progress}%` }}
          aria-hidden="true"
        />
      )}

      <div className="relative flex h-full flex-col gap-0.5 px-2 py-1.5 pl-2.5">
        <div className="flex items-center gap-1.5">
          <span
            className="rounded px-1 py-0.5 font-mono text-[0.55rem] font-bold leading-none"
            style={{ backgroundColor: section.color, color: section.text }}
          >
            {section.short}
          </span>
          {width > 92 && (
            <span className="truncate text-[0.72rem] font-semibold text-mist-100">
              {section.label}
            </span>
          )}
          <span className="ml-auto shrink-0 font-mono text-[0.56rem] tabular-nums text-mist-400">
            {(block.end - block.start).toFixed(1)}s
          </span>
        </div>

        {width > 74 && (
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: dynamics.color }} />
            <span className="truncate text-[0.62rem] text-mist-300">{dynamics.short}</span>
          </div>
        )}

        <div className="mt-auto flex items-end gap-1" aria-hidden="true">
          <div className="flex flex-1 gap-[2px]">
            {Array.from({ length: 10 }).map((_, index) => (
              <span
                key={index}
                className="h-1.5 flex-1 rounded-[1px]"
                style={{
                  backgroundColor: index < level ? dynamics.color : 'rgba(255,255,255,0.09)',
                  opacity: index < level ? 0.55 + (index / 10) * 0.45 : 1,
                }}
              />
            ))}
          </div>
          <span className="font-mono text-[0.55rem] leading-none text-mist-400">{level}</span>
        </div>

        {width > 150 && block.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 overflow-hidden">
            {block.tags.slice(0, 2).map((tagId) => (
              <span
                key={tagId}
                className="max-w-full truncate rounded-full border border-white/10 bg-black/20 px-1.5 py-0.5 text-[0.55rem] leading-[1.15] text-mist-300"
              >
                {getTag(tagId).label}
              </span>
            ))}
            {block.tags.length > 2 && (
              <span className="rounded-full border border-white/10 bg-black/20 px-1.5 py-0.5 text-[0.55rem] text-mist-400">
                +{block.tags.length - 2}
              </span>
            )}
          </div>
        )}
      </div>

      <span
        onPointerDown={(event) => beginDrag(event, 'start')}
        className="absolute inset-y-0 left-0 w-3 cursor-ew-resize bg-transparent transition-colors hover:bg-vu-500/40"
        aria-hidden="true"
      />
      <span
        onPointerDown={(event) => beginDrag(event, 'end')}
        className="absolute inset-y-0 right-0 w-3 cursor-ew-resize bg-transparent transition-colors hover:bg-vu-500/40"
        aria-hidden="true"
      />
    </div>
  )
}

export default function SongMapPanel({
  duration,
  bpm,
  blocks,
  selected,
  currentTime,
  pxPerSec,
  stripRef,
  addMode,
  onToggleAddMode,
  onSelect,
  onAdd,
  onUpdate,
  onRemove,
  onDuplicate,
  onClear,
  onSeek,
  onExport,
  exportLabel = 'Exportar PDF',
  exportBusy = false,
  exportError = false,
}) {
  const laneRef = useRef(null)
  const [draft, setDraft] = useState(null)

  const ordered = useMemo(() => [...blocks].sort((a, b) => a.start - b.start), [blocks])
  const activeBlock = ordered.find((block) => currentTime >= block.start && currentTime < block.end) ?? null
  const selectedIndex = selected ? ordered.findIndex((block) => block.id === selected.id) : -1
  const covered = Math.round(coverage(ordered, duration))

  const timeAt = useCallback(
    (clientX) => {
      const strip = stripRef.current
      if (!strip || !pxPerSec) return 0
      const rect = strip.getBoundingClientRect()
      return Math.min(duration, Math.max(0, (clientX - rect.left) / pxPerSec))
    },
    [duration, pxPerSec, stripRef],
  )

  const defaultLength = useCallback(() => {
    const bars = bpm ? (60 / bpm) * 8 : 8
    return Math.min(bars, Math.max(2, duration * 0.15))
  }, [bpm, duration])

  const handlePointerDown = (event) => {
    if (event.button !== 0) return
    if (event.target.closest('[data-block]')) return
    if (!pxPerSec) return

    const step = snapStep(bpm)
    const anchor = snapTime(timeAt(event.clientX), step)
    const originX = event.clientX
    let moved = false
    setDraft({ start: anchor, end: anchor })

    const onMove = (ev) => {
      if (Math.abs(ev.clientX - originX) > 3) moved = true
      const current = snapTime(timeAt(ev.clientX), step)
      setDraft({ start: Math.min(anchor, current), end: Math.max(anchor, current) })
    }

    const onUp = (ev) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      setDraft(null)
      const current = snapTime(timeAt(ev.clientX), step)
      const start = Math.min(anchor, current)
      const end = Math.max(anchor, current)
      if (moved && end - start >= MIN_BLOCK_LENGTH) onAdd(start, end)
      else onAdd(anchor, Math.min(duration, anchor + defaultLength()))
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const barWidth = bpm && pxPerSec ? (60 / bpm) * 4 * pxPerSec : 0

  return (
    <section className="panel p-4 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="panel-label">Mapa musical</span>
          <span className="chip">
            {ordered.length} {ordered.length === 1 ? 'bloco' : 'blocos'}
          </span>
          <span className="chip hidden sm:inline-flex">{covered}% coberto</span>
          {activeBlock && (
            <span className="chip border-vu-500/40 bg-vu-500/10 text-vu-300">
              agora: {getSection(activeBlock.section).label}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleAddMode}
            aria-pressed={addMode}
            className={['btn px-2.5 py-1.5 text-[0.72rem]', addMode ? 'btn-on' : ''].join(' ')}
            title="Clique na forma de onda para criar um bloco naquele ponto"
          >
            <CrosshairIcon className="h-3.5 w-3.5" />
            {addMode ? 'Clique na onda…' : 'Adicionar na onda'}
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={!ordered.length}
            className="btn h-8 w-8 p-0"
            aria-label="Limpar mapa"
            title="Limpar mapa"
          >
            <TrashIcon className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onExport}
            disabled={!ordered.length || exportBusy}
            className={[
              'btn px-3 py-1.5 text-[0.72rem]',
              exportError ? 'border-alert-500/50 text-alert-500' : 'btn-accent',
            ].join(' ')}
          >
            {exportBusy ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />
            ) : (
              <DownloadIcon className="h-3.5 w-3.5" />
            )}
            {exportLabel}
          </button>
        </div>
      </header>

      <div
        ref={laneRef}
        data-testid="map-lane"
        onPointerDown={handlePointerDown}
        className={[
          'relative mt-3 h-[112px] cursor-crosshair overflow-hidden rounded-xl border bg-[#05070a]',
          addMode ? 'border-vu-500/60 ring-1 ring-vu-500/30' : 'border-white/6',
        ].join(' ')}
      >
        <div
          ref={stripRef}
          className="absolute inset-y-0 left-0 will-change-transform"
          style={{ width: `${duration * pxPerSec}px` }}
        >
          {barWidth > 28 && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  'linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)',
                backgroundSize: `${barWidth}px 100%`,
              }}
              aria-hidden="true"
            />
          )}

          {ordered.map((block) => (
            <MapBlock
              key={block.id}
              block={block}
              pxPerSec={pxPerSec}
              duration={duration}
              bpm={bpm}
              isActive={activeBlock?.id === block.id}
              currentTime={currentTime}
              selected={selected?.id === block.id}
              onSelect={onSelect}
              onUpdate={onUpdate}
              onSeek={onSeek}
            />
          ))}

          {draft && (
            <div
              className="pointer-events-none absolute inset-y-1 rounded-lg border border-dashed border-vu-500/70 bg-vu-500/10"
              style={{
                left: `${draft.start * pxPerSec}px`,
                width: `${Math.max(2, (draft.end - draft.start) * pxPerSec)}px`,
              }}
            />
          )}
        </div>

        {!ordered.length && !draft && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center px-4 text-center">
            <div>
              <p className="text-sm font-medium text-mist-200">Monte o mapa da música</p>
              <p className="mt-1 text-[0.7rem] text-mist-400">
                Arraste aqui para desenhar um bloco, clique para criar um de 2 compassos, ou use
                “Adicionar na onda”.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {['intro', 'verso', 'pre', 'refrao', 'ponte', 'solo', 'outro'].map((id) => {
            const section = getSection(id)
            return (
              <span key={id} className="flex items-center gap-1 font-mono text-[0.58rem] text-mist-400">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: section.color }} />
                {section.label}
              </span>
            )
          })}
        </div>
        <p className="font-mono text-[0.58rem] text-mist-400/80">
          Arraste o bloco para mover · bordas para redimensionar · clique para selecionar
        </p>
      </div>

      {selected && (
        <BlockEditor
          block={selected}
          index={selectedIndex}
          total={ordered.length}
          currentTime={currentTime}
          onUpdate={(patch) => onUpdate(selected.id, patch)}
          onDelete={() => onRemove(selected.id)}
          onDuplicate={() => onDuplicate(selected.id)}
          onClose={() => onSelect(null)}
        />
      )}

      {!selected && ordered.length > 0 && (
        <p className="mt-3 flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2 text-[0.68rem] text-mist-400">
          <PlusIcon className="h-3.5 w-3.5 text-vu-500" />
          Selecione um bloco para editar seção, dinâmica, intensidade e tags — ou arraste na grade para
          criar outro.
        </p>
      )}
    </section>
  )
}
