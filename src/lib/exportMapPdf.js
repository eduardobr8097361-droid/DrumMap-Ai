import { jsPDF } from 'jspdf'
import { getDynamics, getSection, getTag, sortBlocks } from './songMap.js'

const PAGE_W = 210
const PAGE_H = 297
const MARGIN = 14
const CONTENT_W = PAGE_W - MARGIN * 2

const COLORS = {
  ink: [20, 24, 30],
  muted: [108, 117, 130],
  line: [219, 223, 229],
  soft: [244, 246, 248],
  header: [233, 236, 241],
  zebra: [249, 250, 251],
  accent: [176, 112, 0],
}

const hexToRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

const clock = (seconds) => {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0
  const minutes = Math.floor(safe / 60)
  const rest = safe - minutes * 60
  return `${minutes}:${rest.toFixed(1).padStart(4, '0')}`
}

const durationLabel = (seconds) => {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0
  return `${Math.floor(safe / 60)}:${String(Math.round(safe % 60)).padStart(2, '0')}`
}

const sanitize = (name) =>
  (name || 'faixa')
    .replace(/\.[^.]+$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'faixa'

const COLUMNS = [
  { key: 'time', label: 'Tempo', x: 0, width: 27 },
  { key: 'length', label: 'Duração', x: 27, width: 17 },
  { key: 'section', label: 'Seção', x: 44, width: 31 },
  { key: 'dynamics', label: 'Dinâmica', x: 75, width: 38 },
  { key: 'level', label: 'Intensidade', x: 113, width: 29 },
  { key: 'tags', label: 'Arranjo', x: 142, width: 40 },
]

function drawMasthead(doc, { trackName, duration, bpm, count, compact = false }) {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(...COLORS.accent)
  doc.text('DRUMMAP AI', MARGIN, compact ? 14 : 18)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...COLORS.muted)
  doc.text(compact ? 'Mapa de bateria (continuação)' : 'Mapa de bateria', PAGE_W - MARGIN, compact ? 14 : 18, {
    align: 'right',
  })

  if (compact) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(...COLORS.ink)
    doc.text(trackName, MARGIN, 20)
    return 26
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.setTextColor(...COLORS.ink)
  const titleLines = doc.splitTextToSize(trackName, CONTENT_W)
  doc.text(titleLines, MARGIN, 27)
  let y = 27 + (titleLines.length - 1) * 7.5

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...COLORS.muted)
  const meta = [
    bpm ? `BPM ${Math.round(bpm)}` : 'BPM não detectado',
    `Duração ${durationLabel(duration)}`,
    `${count} ${count === 1 ? 'bloco' : 'blocos'}`,
    new Date().toLocaleDateString('pt-BR'),
  ].join('   ·   ')
  doc.text(meta, MARGIN, y + 6.5)
  return y + 12
}

function drawOverview(doc, blocks, duration, top) {
  const height = 12
  const total = Math.max(duration, 0.001)

  doc.setFillColor(...COLORS.soft)
  doc.rect(MARGIN, top, CONTENT_W, height, 'F')

  blocks.forEach((block) => {
    const section = getSection(block.section)
    const dynamics = getDynamics(block.dynamics)
    const x = MARGIN + (block.start / total) * CONTENT_W
    const width = Math.max(0.6, ((block.end - block.start) / total) * CONTENT_W)

    doc.setFillColor(...hexToRgb(section.color))
    doc.rect(x, top, width, height - 2.2, 'F')
    doc.setFillColor(...hexToRgb(dynamics.color))
    doc.rect(x, top + height - 2.2, width, 2.2, 'F')

    if (width > 13) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(6.6)
      doc.setTextColor(...hexToRgb(section.text))
      doc.text(section.short, x + width / 2, top + height / 2 - 0.6, { align: 'center' })
    }
  })

  doc.setDrawColor(...COLORS.line)
  doc.setLineWidth(0.2)
  doc.rect(MARGIN, top, CONTENT_W, height, 'S')

  // time axis
  const ticks = 8
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.2)
  doc.setTextColor(...COLORS.muted)
  for (let i = 0; i <= ticks; i += 1) {
    const x = MARGIN + (i / ticks) * CONTENT_W
    doc.setDrawColor(...COLORS.line)
    doc.line(x, top + height, x, top + height + 1.4)
    doc.text(clock((i / ticks) * total), x, top + height + 4.4, {
      align: i === 0 ? 'left' : i === ticks ? 'right' : 'center',
    })
  }
  return top + height + 9
}

function drawLegend(doc, top) {
  const dynamics = ['tacet', 'entrada', 'crescendo', 'forte', 'breakdown'].map(getDynamics)
  let x = MARGIN
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.8)
  dynamics.forEach((item) => {
    doc.setFillColor(...hexToRgb(item.color))
    doc.circle(x + 1.4, top - 1.2, 1.2, 'F')
    doc.setTextColor(...COLORS.muted)
    doc.text(item.label, x + 3.6, top)
    x += doc.getTextWidth(item.label) + 9
  })
}

function drawTableHeader(doc, top) {
  const height = 8
  doc.setFillColor(...COLORS.header)
  doc.rect(MARGIN, top, CONTENT_W, height, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.8)
  doc.setTextColor(...COLORS.muted)
  COLUMNS.forEach((column) => {
    doc.text(column.label.toUpperCase(), MARGIN + column.x + 2, top + 5.1)
  })
  return top + height
}

function drawRow(doc, block, index, top) {
  const section = getSection(block.section)
  const dynamics = getDynamics(block.dynamics)
  const tags = block.tags.map((tag) => getTag(tag).label)
  const tagText = tags.length ? tags.join(' · ') : '—'

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  const tagLines = doc.splitTextToSize(tagText, COLUMNS[5].width - 4).slice(0, 2)
  const rowHeight = Math.max(11, 6.4 + tagLines.length * 3.4)

  if (index % 2 === 1) {
    doc.setFillColor(...COLORS.zebra)
    doc.rect(MARGIN, top, CONTENT_W, rowHeight, 'F')
  }

  const baseline = top + 6.4

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.4)
  doc.setTextColor(...COLORS.ink)
  doc.text(`${clock(block.start)}`, MARGIN + 2, baseline)
  doc.setFontSize(6.6)
  doc.setTextColor(...COLORS.muted)
  doc.text(`até ${clock(block.end)}`, MARGIN + 2, baseline + 3.4)

  doc.setFontSize(7.4)
  doc.setTextColor(...COLORS.ink)
  doc.text(`${(block.end - block.start).toFixed(1)}s`, MARGIN + COLUMNS[1].x + 2, baseline)

  // section badge
  const badgeX = MARGIN + COLUMNS[2].x + 2
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.2)
  const badgeLabel = section.label
  const badgeWidth = Math.min(COLUMNS[2].width - 4, doc.getTextWidth(badgeLabel) + 5)
  doc.setFillColor(...hexToRgb(section.color))
  doc.roundedRect(badgeX, top + 2.4, badgeWidth, 5.4, 1.6, 1.6, 'F')
  doc.setTextColor(...hexToRgb(section.text))
  doc.text(badgeLabel, badgeX + 2.5, top + 6.1)

  // dynamics
  const dynX = MARGIN + COLUMNS[3].x + 2
  doc.setFillColor(...hexToRgb(dynamics.color))
  doc.circle(dynX + 1.2, top + 5.1, 1.2, 'F')
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.2)
  doc.setTextColor(...COLORS.ink)
  doc.text(dynamics.label, dynX + 3.6, top + 6.1)

  // intensity meter
  const levelX = MARGIN + COLUMNS[4].x + 2
  const level = Math.max(0, Math.min(10, Math.round(block.level)))
  for (let i = 0; i < 10; i += 1) {
    const cellX = levelX + i * 2.35
    if (i < level) {
      doc.setFillColor(...hexToRgb(dynamics.color))
      doc.rect(cellX, top + 3.2, 1.9, 4.2, 'F')
    } else {
      doc.setFillColor(232, 235, 239)
      doc.rect(cellX, top + 3.2, 1.9, 4.2, 'F')
    }
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.4)
  doc.setTextColor(...COLORS.muted)
  doc.text(`${level}`, levelX + 25, top + 6.4)

  // tags
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...COLORS.ink)
  doc.text(tagLines, MARGIN + COLUMNS[5].x + 2, baseline)

  doc.setDrawColor(...COLORS.line)
  doc.setLineWidth(0.15)
  doc.line(MARGIN, top + rowHeight, MARGIN + CONTENT_W, top + rowHeight)

  return top + rowHeight
}

function drawFooter(doc, page, pages) {
  doc.setDrawColor(...COLORS.line)
  doc.setLineWidth(0.2)
  doc.line(MARGIN, PAGE_H - 12, PAGE_W - MARGIN, PAGE_H - 12)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.8)
  doc.setTextColor(...COLORS.muted)
  doc.text('DrumMap AI · mapa de bateria', MARGIN, PAGE_H - 7.5)
  doc.text(`Página ${page} de ${pages}`, PAGE_W - MARGIN, PAGE_H - 7.5, { align: 'right' })
}

/** Builds the print-ready A4 PDF document (light theme, vector text). */
export function buildSongMapPdf({ trackName, duration, bpm, blocks }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const sorted = sortBlocks(blocks)

  let y = drawMasthead(doc, { trackName, duration, bpm, count: sorted.length })
  y = drawOverview(doc, sorted, duration, y)
  drawLegend(doc, y + 1)
  y = drawTableHeader(doc, y + 4)

  sorted.forEach((block, index) => {
    const estimated = 15
    if (y + estimated > PAGE_H - 20) {
      doc.addPage()
      y = drawMasthead(doc, { trackName, duration, bpm, count: sorted.length, compact: true })
      y = drawTableHeader(doc, y)
    }
    y = drawRow(doc, block, index, y)
  })

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    drawFooter(doc, page, pages)
  }

  doc.setProperties({
    title: `${trackName} — mapa de bateria`,
    subject: 'Mapa musical de bateria gerado pelo DrumMap AI',
    creator: 'DrumMap AI',
  })
  return doc
}

export function exportSongMapPdf(options) {
  const doc = buildSongMapPdf(options)
  doc.save(`${sanitize(options.trackName)}-mapa-bateria.pdf`)
}
