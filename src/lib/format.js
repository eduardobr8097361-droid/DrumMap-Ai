/** Formats seconds as m:ss.d (one decimal by default). */
export function formatClock(seconds, decimals = 1) {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0
  const minutes = Math.floor(safe / 60)
  const rest = safe - minutes * 60
  const restStr = rest.toFixed(decimals).padStart(decimals > 0 ? decimals + 3 : 2, '0')
  return `${minutes}:${restStr}`
}

/** Formats seconds as mm:ss for compact metadata. */
export function formatDuration(seconds) {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0
  const minutes = Math.floor(safe / 60)
  const rest = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`
}

export function formatSpeed(rate) {
  return `${Number(rate.toFixed(2))}x`
}
