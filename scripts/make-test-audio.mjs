/**
 * Dev-only: writes a stereo drum-loop WAV used to smoke-test the player.
 * Run: node scripts/make-test-audio.mjs /tmp/test-groove.wav [bpm] [seconds]
 */
import { writeFileSync } from 'node:fs'

const RATE = 44100
const outPath = process.argv[2] ?? '/tmp/test-groove.wav'
const bpm = Number(process.argv[3] ?? 100)
const seconds = Number(process.argv[4] ?? 24)
const frames = Math.floor(RATE * seconds)
const left = new Float32Array(frames)
const right = new Float32Array(frames)

const add = (start, fn) => {
  for (let i = 0; i < frames - start; i += 1) {
    const t = i / RATE
    const [l, r] = fn(t)
    if (!Number.isFinite(l)) break
    left[start + i] += l
    right[start + i] += r
  }
}

function kick(at, gain = 0.9) {
  add(Math.floor(at * RATE), (t) => {
    if (t > 0.2) return [0, 0]
    const env = Math.exp(-t * 24)
    const freq = 120 - 70 * Math.min(1, t / 0.1)
    const v = Math.sin(2 * Math.PI * freq * t) * env * gain
    return [v, v]
  })
}

function snare(at, gain = 0.45) {
  add(Math.floor(at * RATE), (t) => {
    if (t > 0.16) return [0, 0]
    const env = Math.exp(-t * 32)
    const noise = Math.random() * 2 - 1
    const body = Math.sin(2 * Math.PI * 185 * t) * 0.35
    return [(noise * 0.8 + body) * env * gain, (noise * 0.7 + body) * env * gain]
  })
}

function hat(at, gain = 0.12) {
  add(Math.floor(at * RATE), (t) => {
    if (t > 0.06) return [0, 0]
    const env = Math.exp(-t * 70)
    const noise = Math.random() * 2 - 1
    return [noise * env * gain * 0.7, noise * env * gain]
  })
}

function bass(at, duration, freq, gain = 0.14) {
  add(Math.floor(at * RATE), (t) => {
    if (t > duration) return [0, 0]
    const attack = Math.min(1, t * 120)
    const env = Math.exp(-t * 2.2) * attack
    const v = Math.sin(2 * Math.PI * freq * t) * env * gain
    return [v, v]
  })
}

const beat = 60 / bpm
const total = Math.floor(seconds / beat)
const notes = [110, 98, 87.3, 110]
for (let b = 0; b < total; b += 1) {
  const at = b * beat
  if (b % 4 === 0 || b % 4 === 2) kick(at)
  if (b % 4 === 1 || b % 4 === 3) snare(at)
  kick(at + beat * 0.5, 0.35)
  for (let h = 0; h < 2; h += 1) hat(at + (h * beat) / 2, h === 0 ? 0.14 : 0.09)
  bass(at, beat * 0.85, notes[b % 4])
  if (b % 16 === 15) {
    for (let k = 0; k < 4; k += 1) snare(at + (beat * k) / 4, 0.3)
  }
}

// 16-bit PCM WAV
const dataLength = frames * 4
const buffer = Buffer.alloc(44 + dataLength)
buffer.write('RIFF', 0)
buffer.writeUInt32LE(36 + dataLength, 4)
buffer.write('WAVE', 8)
buffer.write('fmt ', 12)
buffer.writeUInt32LE(16, 16)
buffer.writeUInt16LE(1, 20)
buffer.writeUInt16LE(2, 22)
buffer.writeUInt32LE(RATE, 24)
buffer.writeUInt32LE(RATE * 4, 28)
buffer.writeUInt16LE(4, 32)
buffer.writeUInt16LE(16, 34)
buffer.write('data', 36)
buffer.writeUInt32LE(dataLength, 40)

const toPcm = (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767)))
let offset = 44
for (let i = 0; i < frames; i += 1) {
  buffer.writeInt16LE(toPcm(left[i]), offset)
  buffer.writeInt16LE(toPcm(right[i]), offset + 2)
  offset += 4
}

writeFileSync(outPath, buffer)
console.log(`wrote ${outPath} (${seconds}s, ${bpm} BPM)`)
