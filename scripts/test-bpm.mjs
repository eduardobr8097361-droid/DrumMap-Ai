/**
 * Dev-only sanity check for the BPM estimator (run: node scripts/test-bpm.mjs).
 * Builds synthetic drum patterns and reports the detected tempo.
 */
import { analyzeAudioBuffer } from '../src/lib/bpm.js'

const RATE = 44100

function makeBuffer(seconds, channels = 1) {
  const data = Array.from({ length: channels }, () => new Float32Array(Math.floor(RATE * seconds)))
  return {
    sampleRate: RATE,
    numberOfChannels: channels,
    length: data[0].length,
    duration: seconds,
    getChannelData: (i) => data[i],
  }
}

function kick(buffer, at, gain = 0.9) {
  const data = buffer.getChannelData(0)
  const start = Math.floor(at * RATE)
  for (let i = 0; i < RATE * 0.18 && start + i < data.length; i += 1) {
    const t = i / RATE
    const env = Math.exp(-t * 26)
    const freq = 110 - 70 * Math.min(1, t / 0.12)
    data[start + i] += Math.sin(2 * Math.PI * freq * t) * env * gain
  }
}

function snare(buffer, at, gain = 0.5) {
  const data = buffer.getChannelData(0)
  const start = Math.floor(at * RATE)
  for (let i = 0; i < RATE * 0.14 && start + i < data.length; i += 1) {
    const t = i / RATE
    const env = Math.exp(-t * 38)
    data[start + i] += (Math.random() * 2 - 1) * env * gain + Math.sin(2 * Math.PI * 190 * t) * env * gain * 0.4
  }
}

function hat(buffer, at, gain = 0.12) {
  const data = buffer.getChannelData(0)
  const start = Math.floor(at * RATE)
  for (let i = 0; i < RATE * 0.05 && start + i < data.length; i += 1) {
    const t = i / RATE
    data[start + i] += (Math.random() * 2 - 1) * Math.exp(-t * 90) * gain
  }
}

function drumPattern(bpm, seconds, { hatsPerBeat = 2, swing = 0 } = {}) {
  const buffer = makeBuffer(seconds)
  const beat = 60 / bpm
  const totalBeats = Math.floor(seconds / beat)
  for (let b = 0; b < totalBeats; b += 1) {
    const at = b * beat
    if (b % 2 === 0) kick(buffer, at)
    else snare(buffer, at)
    kick(buffer, at + beat * 0.5, 0.5)
    for (let h = 0; h < hatsPerBeat; h += 1) {
      const offset = (h / hatsPerBeat) * beat * (1 + swing)
      hat(buffer, at + offset)
    }
  }
  return buffer
}

const cases = [
  ['click 120', drumPattern(120, 40)],
  ['rock 90', drumPattern(90, 40)],
  ['punk 174', drumPattern(174, 40, { hatsPerBeat: 1 })],
  ['ballad 72', drumPattern(72, 40)],
  ['techno 128 hats16', drumPattern(128, 40, { hatsPerBeat: 4 })],
  ['noise', (() => {
    const b = makeBuffer(30)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * 0.3
    return b
  })()],
]

for (const [name, buffer] of cases) {
  const started = Date.now()
  const result = analyzeAudioBuffer(buffer)
  console.log(
    `${name.padEnd(20)} -> ${String(result.bpm).padStart(6)} BPM  conf ${String(result.confidence).padStart(3)}  alt ${result.alternates.map((a) => `${a.label}:${a.bpm}`).join(' ')}  (${Date.now() - started} ms)`,
  )
}
