/**
 * Local BPM estimation for DrumMap AI.
 *
 * Pipeline: decode with the Web Audio API -> mono mixdown -> downsample to
 * ~11 kHz -> short-time energy envelope -> half-wave rectified onset flux ->
 * normalized autocorrelation -> tempo candidate scoring with a log-normal
 * prior -> octave (half/double) correction -> confidence.
 *
 * Everything runs in the browser; no audio ever leaves the device.
 */

export const MIN_BPM = 60
export const MAX_BPM = 200
const ANALYSIS_RATE = 11025
const MAX_ANALYSIS_SECONDS = 150
const HOP = 256
const WIN = 1024

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/** Gentle preference for common musical tempos, used to resolve octave errors. */
function tempoPrior(bpm) {
  const octaves = Math.log2(bpm / 118)
  return Math.exp(-0.5 * (octaves / 1.0) ** 2)
}

function toMono(buffer) {
  const { numberOfChannels, length } = buffer
  if (numberOfChannels === 1) return buffer.getChannelData(0)
  const out = new Float32Array(length)
  for (let c = 0; c < numberOfChannels; c += 1) {
    const channel = buffer.getChannelData(c)
    for (let i = 0; i < length; i += 1) out[i] += channel[i] / numberOfChannels
  }
  return out
}

/** Box-filtered decimation (cheap anti-aliasing before the envelope step). */
function downsample(input, sourceRate, targetRate) {
  if (sourceRate <= targetRate) return input
  const ratio = sourceRate / targetRate
  const outLength = Math.floor(input.length / ratio)
  const out = new Float32Array(outLength)
  const window = Math.max(1, Math.round(ratio))
  for (let i = 0; i < outLength; i += 1) {
    const start = Math.round(i * ratio)
    let sum = 0
    for (let j = 0; j < window; j += 1) sum += input[start + j] ?? 0
    out[i] = sum / window
  }
  return out
}

/** Short-time log-energy envelope and its positive first difference. */
export function onsetEnvelope(signal, sampleRate) {
  const frames = Math.max(1, Math.floor((signal.length - WIN) / HOP))
  const energy = new Float32Array(frames)
  for (let f = 0; f < frames; f += 1) {
    const start = f * HOP
    let sum = 0
    for (let i = 0; i < WIN; i += 1) {
      const v = signal[start + i]
      sum += v * v
    }
    energy[f] = Math.log1p(Math.sqrt(sum / WIN) * 60)
  }

  const flux = new Float32Array(frames)
  for (let f = 1; f < frames; f += 1) flux[f] = Math.max(0, energy[f] - energy[f - 1])

  // Remove the local mean so steady passages do not dominate the correlation.
  const smooth = new Float32Array(frames)
  const radius = 12
  let running = 0
  for (let f = 0; f < frames; f += 1) {
    running += flux[f]
    if (f - radius - 1 >= 0) running -= flux[f - radius - 1]
    const lo = Math.max(0, f - radius)
    const hi = Math.min(frames - 1, f + radius)
    smooth[f] = running / (hi - lo + 1)
  }
  for (let f = 0; f < frames; f += 1) flux[f] = Math.max(0, flux[f] - smooth[f])

  return { flux, fps: sampleRate / HOP }
}

function autocorrelate(x, maxLag) {
  const n = x.length
  const ac = new Float32Array(maxLag + 1)
  for (let lag = 1; lag <= maxLag; lag += 1) {
    let num = 0
    let e1 = 0
    let e2 = 0
    for (let i = 0; i + lag < n; i += 1) {
      const a = x[i]
      const b = x[i + lag]
      num += a * b
      e1 += a * a
      e2 += b * b
    }
    ac[lag] = num / Math.sqrt(e1 * e2 + 1e-12)
  }
  return ac
}

function sampleAutocorrelation(ac, lag) {
  if (!(lag >= 1) || lag >= ac.length - 1) return 0
  const i = Math.floor(lag)
  const frac = lag - i
  return ac[i] + (ac[i + 1] - ac[i]) * frac
}

/**
 * Pure tempo estimation over an onset envelope.
 * @param {Float32Array} flux onset strength
 * @param {number} fps envelope frames per second
 * @param {number} duration analyzed duration in seconds
 */
export function estimateTempo(flux, fps, duration) {
  const n = flux.length
  if (n < fps * 4) {
    throw new Error('A faixa é curta demais para estimar o BPM com segurança.')
  }

  const maxLag = Math.min(Math.floor(fps * 2), n - 4)
  const ac = autocorrelate(flux, maxLag)

  const lagForBpm = (bpm) => (60 / bpm) * fps
  const candidates = []
  for (let bpm = MIN_BPM; bpm <= MAX_BPM; bpm += 0.5) {
    const lag = lagForBpm(bpm)
    if (lag >= maxLag - 1) continue
    // Comb score: the beat period plus its 2nd and 3rd harmonics. This keeps
    // the estimate on a metrical level instead of a random 1.5x subdivision.
    const comb =
      sampleAutocorrelation(ac, lag) +
      0.5 * sampleAutocorrelation(ac, lag * 2) +
      0.33 * sampleAutocorrelation(ac, lag * 3)
    candidates.push({ bpm, comb, score: comb * tempoPrior(bpm) })
  }
  if (candidates.length === 0) {
    throw new Error('Não foi possível encontrar uma pulsação estável nesta faixa.')
  }

  let bestIndex = 0
  candidates.forEach((candidate, index) => {
    if (candidate.score > candidates[bestIndex].score) bestIndex = index
  })
  const best = candidates[bestIndex]

  // Parabolic refinement around the winning candidate.
  const prev = candidates[bestIndex - 1]?.score ?? best.score
  const next = candidates[bestIndex + 1]?.score ?? best.score
  const denom = prev - 2 * best.score + next
  const shift = Math.abs(denom) > 1e-9 ? (0.5 * (prev - next)) / denom : 0
  const bpm = clamp(best.bpm + clamp(shift, -1, 1) * 0.5, MIN_BPM, MAX_BPM)

  // Confidence: how far the winning comb score stands out from the average.
  const meanComb = candidates.reduce((sum, c) => sum + c.comb, 0) / candidates.length
  const ratio = best.comb / Math.max(1e-6, meanComb)
  const lengthFactor = 0.6 + 0.4 * clamp(duration / 25, 0, 1)
  const confidence = Math.round(clamp((Math.log(ratio) / Math.log(12)) * 100 * lengthFactor, 3, 99))

  const alternates = [
    { label: 'metade', bpm: Math.round(bpm / 2) },
    { label: 'dobro', bpm: Math.round(bpm * 2) },
  ].filter((item) => item.bpm >= MIN_BPM && item.bpm <= MAX_BPM)

  return {
    bpm: Math.round(bpm),
    confidence,
    alternates,
    analyzedSeconds: Math.round(duration),
  }
}

/** Runs the analysis on a decoded AudioBuffer (works in browsers and tests). */
export function analyzeAudioBuffer(audioBuffer) {
  const mono = toMono(audioBuffer)
  const limit = Math.min(mono.length, Math.floor(audioBuffer.sampleRate * MAX_ANALYSIS_SECONDS))
  const signal = downsample(mono.subarray(0, limit), audioBuffer.sampleRate, ANALYSIS_RATE)
  const { flux, fps } = onsetEnvelope(signal, ANALYSIS_RATE)
  return estimateTempo(flux, fps, limit / audioBuffer.sampleRate)
}

/**
 * Decodes an uploaded MP3/WAV with the Web Audio API and estimates its BPM.
 * @param {ArrayBuffer} arrayBuffer raw file bytes
 * @param {(progress: number) => void} [onProgress] 0..1 progress callback
 */
export async function detectBpm(arrayBuffer, onProgress = () => {}) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext
  if (!AudioContextClass) {
    throw new Error('Este navegador não suporta a Web Audio API.')
  }

  onProgress(0.08)
  const context = new AudioContextClass()
  let audioBuffer
  try {
    audioBuffer = await context.decodeAudioData(arrayBuffer.slice(0))
  } catch {
    throw new Error('Não foi possível decodificar o áudio para analisar o BPM.')
  } finally {
    context.close().catch(() => {})
  }

  onProgress(0.4)
  await new Promise((resolve) => setTimeout(resolve, 30))
  onProgress(0.65)
  const result = analyzeAudioBuffer(audioBuffer)
  onProgress(1)
  return result
}
