/** Song-map vocabulary: sections, drum dynamics and arrangement tags. */

export const SECTIONS = [
  { id: 'intro', label: 'Intro', short: 'INT', color: '#7d8b9c', text: '#101418' },
  { id: 'verso', label: 'Verso', short: 'VER', color: '#4c9df0', text: '#06101c' },
  { id: 'pre', label: 'Pré-Refrão', short: 'PRE', color: '#a78bfa', text: '#120a24' },
  { id: 'refrao', label: 'Refrão', short: 'REF', color: '#ffb224', text: '#1a1206' },
  { id: 'ponte', label: 'Ponte', short: 'PON', color: '#2dd4bf', text: '#04211d' },
  { id: 'solo', label: 'Solo', short: 'SOL', color: '#ff7ab8', text: '#24061a' },
  { id: 'outro', label: 'Outro', short: 'OUT', color: '#94a3b8', text: '#0d1117' },
]

export const DYNAMICS = [
  { id: 'tacet', label: 'Silêncio/Tacet', short: 'Tacet', color: '#59636f', level: 0 },
  { id: 'entrada', label: 'Entrada', short: 'Entrada', color: '#3ddc97', level: 4 },
  { id: 'crescendo', label: 'Crescendo', short: 'Crescendo', color: '#ffc552', level: 6 },
  { id: 'forte', label: 'Explosão/Forte', short: 'Forte', color: '#ff6b5a', level: 9 },
  { id: 'breakdown', label: 'Queda/Breakdown', short: 'Breakdown', color: '#a78bfa', level: 3 },
]

export const ARRANGEMENT_TAGS = [
  { id: 'tribal', label: 'Levada Tribal / Tons' },
  { id: 'chimbal', label: 'Condução Chimbal' },
  { id: 'ride', label: 'Condução Ride/Pratos' },
  { id: 'virada', label: 'Virada Marcante' },
  { id: 'linear', label: 'Groove Linear' },
  { id: 'ghost', label: 'Ghost Notes' },
  { id: 'halftime', label: 'Condução Half-Time' },
  { id: 'dobradinha', label: 'Dobradinha de Caixa' },
  { id: 'unissono', label: 'Break em Uníssono' },
  { id: 'toms', label: 'Preenchimento de Toms' },
  { id: 'rulo', label: 'Crescendo com Rulo' },
  { id: 'aberto', label: 'Chimbal Aberto' },
]

const sectionMap = new Map(SECTIONS.map((section) => [section.id, section]))
const dynamicsMap = new Map(DYNAMICS.map((dynamics) => [dynamics.id, dynamics]))
const tagMap = new Map(ARRANGEMENT_TAGS.map((tag) => [tag.id, tag]))

export const getSection = (id) => sectionMap.get(id) ?? SECTIONS[0]
export const getDynamics = (id) => dynamicsMap.get(id) ?? DYNAMICS[1]
export const getTag = (id) => tagMap.get(id) ?? { id, label: id }

export const MIN_BLOCK_LENGTH = 0.5

let counter = 0
export function createBlock({ start, end, section = 'verso', dynamics = 'entrada', tags = [], level } = {}) {
  counter += 1
  return {
    id: `blk-${Date.now().toString(36)}-${counter}`,
    start: Math.max(0, start),
    end: Math.max(start + MIN_BLOCK_LENGTH, end),
    section,
    dynamics,
    level: level ?? getDynamics(dynamics).level,
    tags,
  }
}

export function sortBlocks(blocks) {
  return [...blocks].sort((a, b) => a.start - b.start)
}

/** Beat-aware snapping step: 16th notes when a BPM is known, 100 ms otherwise. */
export function snapStep(bpm) {
  return bpm ? 60 / bpm / 4 : 0.1
}

export function snapTime(time, step) {
  return Math.max(0, Math.round(time / step) * step)
}

/** Neighbours around a candidate range, used to keep blocks from overlapping. */
export function neighbourBounds(blocks, block, start, end) {
  let previousEnd = 0
  let nextStart = Infinity
  blocks.forEach((other) => {
    if (other.id === block?.id) return
    if (other.end <= start + 1e-6) previousEnd = Math.max(previousEnd, other.end)
    if (other.start >= end - 1e-6) nextStart = Math.min(nextStart, other.start)
  })
  return { previousEnd, nextStart }
}

export function coverage(blocks, duration) {
  if (!blocks.length) return 0
  const covered = blocks.reduce((sum, block) => sum + (block.end - block.start), 0)
  return duration > 0 ? Math.min(100, (covered / duration) * 100) : 0
}

/** Ordered section flow, collapsing immediate repeats (Verso ×2). */
export function sectionFlow(blocks) {
  const flow = []
  sortBlocks(blocks).forEach((block) => {
    const last = flow[flow.length - 1]
    if (last && last.id === block.section) last.count += 1
    else flow.push({ id: block.section, count: 1 })
  })
  return flow.map((item) => ({ ...getSection(item.id), count: item.count }))
}

export function formatRange(block) {
  const fmt = (value) => {
    const safe = Number.isFinite(value) ? Math.max(0, value) : 0
    const minutes = Math.floor(safe / 60)
    const seconds = safe - minutes * 60
    return `${minutes}:${seconds.toFixed(1).padStart(4, '0')}`
  }
  return `${fmt(block.start)} – ${fmt(block.end)}`
}
