import { ARRANGEMENT_TAGS, DYNAMICS, SECTIONS } from './songMap.js'

export const GEMINI_MODEL = 'gemini-2.5-flash'
export const REPLICATE_DEMUCS_VERSION =
  'cjwbw/demucs:25a173108cff36ef9f80f854c162d01df9e6528be175794b81158fa03836d953'

// Limite conservador para o payload inline do Gemini depois da expansão Base64.
export const INLINE_AUDIO_LIMIT = 13 * 1024 * 1024
const MAX_ANALYSIS_PAYLOAD_BYTES = 13 * 1024 * 1024
const COMPRESS_FROM_BYTES = 8 * 1024 * 1024
const COMPRESS_FROM_SECONDS = 180
const ANALYSIS_TIMEOUT_MS = 8 * 60 * 1000
const ISOLATION_TIMEOUT_MS = 12 * 60 * 1000

const sectionIds = SECTIONS.map((item) => item.id)
const dynamicsIds = DYNAMICS.map((item) => item.id)
const tagIds = ARRANGEMENT_TAGS.map((item) => item.id)

const mapSchema = {
  type: 'object',
  properties: {
    genre: { type: 'string', description: 'Gênero musical principal.' },
    bpm: { type: 'number', description: 'BPM aproximado, entre 40 e 240.' },
    meter: { type: 'string', description: 'Fórmula de compasso, por exemplo 4/4.' },
    blocks: {
      type: 'array',
      description: 'Lista cronológica de blocos cobrindo a música sem sobreposição.',
      items: {
        type: 'object',
        properties: {
          start: { type: 'number', description: 'Início exato em segundos.' },
          end: { type: 'number', description: 'Fim exato em segundos.' },
          section: { type: 'string', enum: sectionIds },
          dynamics: { type: 'string', enum: dynamicsIds },
          level: { type: 'integer', description: 'Intensidade de 0 a 10.' },
          tags: { type: 'array', items: { type: 'string', enum: tagIds } },
        },
        required: ['start', 'end', 'section', 'dynamics', 'level', 'tags'],
        additionalProperties: false,
      },
    },
  },
  required: ['genre', 'bpm', 'meter', 'blocks'],
  additionalProperties: false,
}

const prompt = `Você é um baterista produtor musical e analista de arranjo extremamente preciso.
Analise o áudio inteiro, ouvindo especialmente a bateria, transientes, mudanças de groove, dinâmica,
pratos, tons, viradas e silêncios. Gere um mapa cronológico para estudo de bateria.

Regras obrigatórias:
- Retorne somente o JSON solicitado pelo schema, sem markdown ou comentários.
- Os tempos start/end são segundos desde o começo do áudio, com precisão suficiente para edição.
- Divida a música em blocos contíguos e não sobrepostos. Cubra do segundo 0 até o fim quando for possível.
- Escolha section apenas entre intro, verso, pre, refrao, ponte, solo, outro.
- Escolha dynamics apenas entre tacet, entrada, crescendo, forte, breakdown.
- Use tags apenas entre tribal, chimbal, ride, virada, linear, ghost, halftime, dobradinha, unissono, toms, rulo, aberto.
- Quando a evidência for incerta, faça a melhor estimativa musical e mantenha os tempos cronológicos.
- level é inteiro de 0 a 10 e deve acompanhar a energia percebida da bateria.
`

function report(onProgress, message, percent) {
  onProgress?.(message, percent)
  console.info(`[DrumMap][Áudio] ${message}${Number.isFinite(percent) ? ` (${Math.round(percent)}%)` : ''}`)
}

function throwIfAborted(signal) {
  if (signal?.aborted) {
    throw signal.reason || new DOMException('Operação cancelada.', 'AbortError')
  }
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    if (!signal) return
    const abort = () => {
      window.clearTimeout(timer)
      reject(signal.reason || new DOMException('Operação cancelada.', 'AbortError'))
    }
    if (signal.aborted) abort()
    else signal.addEventListener('abort', abort, { once: true })
  })
}

function createTimeoutController(parentSignal, timeoutMs, label) {
  const controller = new AbortController()
  let timedOut = false
  const timer = window.setTimeout(() => {
    timedOut = true
    controller.abort(new DOMException(`${label} excedeu o limite de tempo.`, 'TimeoutError'))
  }, timeoutMs)
  const relayAbort = () => controller.abort(parentSignal.reason)
  if (parentSignal) {
    if (parentSignal.aborted) relayAbort()
    else parentSignal.addEventListener('abort', relayAbort, { once: true })
  }
  return {
    signal: controller.signal,
    wasTimeout: () => timedOut,
    cleanup: () => {
      window.clearTimeout(timer)
      parentSignal?.removeEventListener('abort', relayAbort)
    },
  }
}

function toDataUrl(blob, { signal, onProgress, message = 'Convertendo áudio para o payload…', progressStart = 0, progressEnd = 100 } = {}) {
  return new Promise((resolve, reject) => {
    throwIfAborted(signal)
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Não foi possível preparar o áudio para a análise.'))
    reader.onabort = () => reject(signal?.reason || new DOMException('Operação cancelada.', 'AbortError'))
    reader.onprogress = (event) => {
      if (event.lengthComputable) {
        const ratio = event.loaded / event.total
        const percent = Math.round(progressStart + ratio * (progressEnd - progressStart))
        onProgress?.(`${message} ${percent}%`, percent)
      }
    }
    reader.onload = () => resolve(reader.result)
    if (signal) signal.addEventListener('abort', () => reader.abort(), { once: true })
    reader.readAsDataURL(blob)
  })
}

function chooseSampleRate(duration) {
  const safeDuration = Math.max(1, Number(duration) || 1)
  // Mantém o Base64 abaixo de aproximadamente 13 MB, mesmo em faixas de 10+ min.
  for (const sampleRate of [8000, 6000, 4000]) {
    const rawBytes = 44 + Math.ceil(safeDuration * sampleRate) * 2
    if (rawBytes * 1.34 <= MAX_ANALYSIS_PAYLOAD_BYTES) return sampleRate
  }
  return 4000
}

function writeAscii(view, offset, value) {
  for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index))
}

async function downsampleToMonoWav(file, duration, { signal, onProgress } = {}) {
  throwIfAborted(signal)
  const targetSampleRate = chooseSampleRate(duration)
  report(onProgress, 'Lendo arquivo local para preparar a análise…', 4)
  const sourceBytes = await file.arrayBuffer()
  throwIfAborted(signal)

  report(onProgress, `Decodificando áudio para ${targetSampleRate / 1000} kHz mono…`, 12)
  // OfflineAudioContext reduz o sample rate já durante a decodificação em browsers
  // que suportam esse caminho, evitando manter uma cópia estéreo de alta resolução.
  const decodeContext = new OfflineAudioContext(1, 1, targetSampleRate)
  const decoded = await decodeContext.decodeAudioData(sourceBytes)
  throwIfAborted(signal)

  const sourceRate = decoded.sampleRate || targetSampleRate
  const outputLength = Math.max(1, Math.ceil(decoded.duration * targetSampleRate))
  const wav = new ArrayBuffer(44 + outputLength * 2)
  const view = new DataView(wav)
  writeAscii(view, 0, 'RIFF')
  view.setUint32(4, 36 + outputLength * 2, true)
  writeAscii(view, 8, 'WAVE')
  writeAscii(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, targetSampleRate, true)
  view.setUint32(28, targetSampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeAscii(view, 36, 'data')
  view.setUint32(40, outputLength * 2, true)

  const channels = Array.from({ length: decoded.numberOfChannels }, (_, channel) => decoded.getChannelData(channel))
  for (let index = 0; index < outputLength; index += 1) {
    const sourcePosition = (index * sourceRate) / targetSampleRate
    const sourceIndex = Math.min(Math.floor(sourcePosition), channels[0].length - 1)
    const nextIndex = Math.min(sourceIndex + 1, channels[0].length - 1)
    const fraction = sourcePosition - sourceIndex
    let sample = 0
    for (const channel of channels) {
      sample += channel[sourceIndex] + (channel[nextIndex] - channel[sourceIndex]) * fraction
    }
    sample /= Math.max(1, channels.length)
    const clipped = Math.max(-1, Math.min(1, sample))
    view.setInt16(44 + index * 2, clipped < 0 ? clipped * 0x8000 : clipped * 0x7fff, true)
    if (index % 131072 === 0) {
      throwIfAborted(signal)
      const percent = 18 + (index / outputLength) * 28
      report(onProgress, 'Comprimindo/convertendo áudio para mono…', percent)
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    }
  }
  report(onProgress, `Áudio reduzido para ${(wav.byteLength / 1024 / 1024).toFixed(1)} MB (${targetSampleRate / 1000} kHz mono).`, 48)
  return new Blob([wav], { type: 'audio/wav' })
}

async function prepareAudioDataUrl(file, duration, { signal, onProgress } = {}) {
  const shouldReduce = file.size > COMPRESS_FROM_BYTES || (Number(duration) || 0) > COMPRESS_FROM_SECONDS
  if (!shouldReduce) {
    report(onProgress, 'Lendo arquivo local sem conversão (arquivo pequeno).', 8)
    const dataUrl = await toDataUrl(file, { signal, onProgress, message: 'Preparando áudio…', progressStart: 8, progressEnd: 48 })
    return { dataUrl, mimeType: file.type || 'audio/mpeg', reduced: false, bytes: file.size }
  }

  const reducedBlob = await downsampleToMonoWav(file, duration, { signal, onProgress })
  const dataUrl = await toDataUrl(reducedBlob, { signal, onProgress, message: 'Convertendo áudio reduzido para envio…', progressStart: 48, progressEnd: 56 })
  return { dataUrl, mimeType: 'audio/wav', reduced: true, bytes: reducedBlob.size }
}

function apiError(response, payload) {
  const message = payload?.error?.message || payload?.message || `HTTP ${response.status}`
  return new Error(message)
}

export async function analyzeAudioWithGemini({ file, apiKey, duration, signal, onProgress }) {
  if (!apiKey) throw new Error('Informe sua chave do Google Gemini em Configurações.')
  if (!file) throw new Error('Nenhum áudio disponível para análise.')

  const request = createTimeoutController(signal, ANALYSIS_TIMEOUT_MS, 'A análise do Gemini')
  try {
    console.info(`[DrumMap][Gemini] Início: ${file.name}, ${(file.size / 1024 / 1024).toFixed(1)} MB, ${Number(duration || 0).toFixed(1)} s.`)
    const prepared = await prepareAudioDataUrl(file, duration, { signal: request.signal, onProgress })
    throwIfAborted(request.signal)
    const comma = prepared.dataUrl.indexOf(',')
    const data = comma >= 0 ? prepared.dataUrl.slice(comma + 1) : prepared.dataUrl
    report(onProgress, 'Enviando áudio para a API Gemini…', 58)
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        signal: request.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { text: `${prompt}\nDuração conhecida pelo player: ${duration.toFixed(2)} segundos.` },
                { inline_data: { mime_type: prepared.mimeType, data } },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: mapSchema,
            temperature: 0.15,
          },
        }),
      },
    )
    report(onProgress, 'Aguardando resposta estruturada do Gemini…', 72)
    const payload = await response.json().catch(() => null)
    if (!response.ok) throw apiError(response, payload)
    const text = payload?.candidates?.[0]?.content?.parts?.find((part) => part.text)?.text
    if (!text) throw new Error('O Gemini não retornou um mapa JSON.')
    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      throw new Error('O Gemini retornou uma resposta que não pôde ser lida como JSON.')
    }
    report(onProgress, 'Mapa recebido e validado.', 100)
    console.info(`[DrumMap][Gemini] Concluído. Payload${prepared.reduced ? ' reduzido' : ''}: ${(prepared.bytes / 1024 / 1024).toFixed(1)} MB.`)
    return normalizeAnalysis(parsed, duration)
  } catch (error) {
    if (request.wasTimeout()) {
      console.error('[DrumMap][Gemini] Timeout.', error)
      throw new Error('A análise do Gemini excedeu o limite de 8 minutos. O processo foi interrompido; tente novamente.')
    }
    console.error('[DrumMap][Gemini] Falha.', error)
    throw error
  } finally {
    request.cleanup()
  }
}

export function normalizeAnalysis(value, duration) {
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : Infinity
  const blocks = Array.isArray(value?.blocks) ? value.blocks : []
  const normalized = blocks
    .map((block) => ({
      start: Math.max(0, Number(block.start)),
      end: Math.min(safeDuration, Number(block.end)),
      section: sectionIds.includes(block.section) ? block.section : 'verso',
      dynamics: dynamicsIds.includes(block.dynamics) ? block.dynamics : 'entrada',
      level: Math.max(0, Math.min(10, Math.round(Number(block.level) || 0))),
      tags: Array.isArray(block.tags) ? block.tags.filter((tag) => tagIds.includes(tag)) : [],
    }))
    .filter((block) => Number.isFinite(block.start) && Number.isFinite(block.end) && block.end - block.start >= 0.5)
    .sort((a, b) => a.start - b.start)

  const clipped = []
  normalized.forEach((block) => {
    const start = Math.max(block.start, clipped.at(-1)?.end ?? 0)
    const end = Math.max(start + 0.5, block.end)
    if (end > start && start < safeDuration) clipped.push({ ...block, start, end: Math.min(end, safeDuration) })
  })

  return {
    genre: String(value?.genre || 'Não identificado'),
    bpm: Number.isFinite(Number(value?.bpm)) ? Math.max(40, Math.min(240, Math.round(Number(value.bpm)))) : null,
    meter: String(value?.meter || '4/4'),
    blocks: clipped,
  }
}

export function outputToDrumsUrl(output) {
  if (!output) return null
  if (typeof output === 'string') return output
  if (Array.isArray(output)) return output.find((item) => typeof item === 'string') || null
  return output.drums || output.drum || output.Drums || null
}

async function mixAudioUrls(urls) {
  const valid = urls.filter(Boolean)
  if (!valid.length) return null
  const context = new AudioContext()
  try {
    const buffers = await Promise.all(valid.map(async (url) => {
      const response = await fetch(url)
      if (!response.ok) throw new Error('Não foi possível baixar um stem do Demucs.')
      return context.decodeAudioData(await response.arrayBuffer())
    }))
    const length = Math.max(...buffers.map((buffer) => buffer.length))
    const sampleRate = buffers[0].sampleRate
    const offline = new OfflineAudioContext(2, length, sampleRate)
    buffers.forEach((buffer) => {
      const source = offline.createBufferSource()
      source.buffer = buffer
      source.connect(offline.destination)
      source.start()
    })
    const rendered = await offline.startRendering()
    const channelCount = Math.min(2, rendered.numberOfChannels)
    const interleaved = new Float32Array(rendered.length * channelCount)
    for (let index = 0; index < rendered.length; index += 1) {
      for (let channel = 0; channel < channelCount; channel += 1) {
        interleaved[index * channelCount + channel] = rendered.getChannelData(channel)[index]
      }
    }
    const wav = new ArrayBuffer(44 + interleaved.length * 2)
    const view = new DataView(wav)
    const write = (offset, value) => [...value].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)))
    write(0, 'RIFF')
    view.setUint32(4, 36 + interleaved.length * 2, true)
    write(8, 'WAVE')
    write(12, 'fmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, channelCount, true)
    view.setUint32(24, sampleRate, true)
    view.setUint32(28, sampleRate * channelCount * 2, true)
    view.setUint16(32, channelCount * 2, true)
    view.setUint16(34, 16, true)
    write(36, 'data')
    view.setUint32(40, interleaved.length * 2, true)
    for (let index = 0; index < interleaved.length; index += 1) {
      const sample = Math.max(-1, Math.min(1, interleaved[index]))
      view.setInt16(44 + index * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
    }
    return URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }))
  } finally {
    await context.close()
  }
}

async function replicateRequest(path, apiKey, options = {}) {
  const response = await fetch(`https://api.replicate.com/v1/${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw apiError(response, payload)
  return payload
}

export async function isolateDrumsWithReplicate({ file, apiKey, duration, signal, onProgress }) {
  if (!apiKey) throw new Error('Informe seu token do Replicate em Configurações.')
  if (!file) throw new Error('Nenhum áudio disponível para isolamento.')

  const request = createTimeoutController(signal, ISOLATION_TIMEOUT_MS, 'O isolamento da bateria')
  try {
    console.info(`[DrumMap][Replicate] Início: ${file.name}, ${(file.size / 1024 / 1024).toFixed(1)} MB.`)
    const prepared = await prepareAudioDataUrl(file, duration, { signal: request.signal, onProgress })
    throwIfAborted(request.signal)
    report(onProgress, 'Enviando áudio reduzido ao Replicate…', 58)
    const prediction = await replicateRequest('predictions', apiKey, {
      method: 'POST',
      signal: request.signal,
      headers: { Prefer: 'wait=5' },
      body: JSON.stringify({
        version: REPLICATE_DEMUCS_VERSION,
        input: { audio: prepared.dataUrl },
      }),
    })
    let current = prediction
    while (current.status === 'starting' || current.status === 'processing') {
      throwIfAborted(request.signal)
      report(onProgress, current.status === 'starting' ? 'Iniciando Demucs…' : 'Separando bateria…', 65)
      await wait(2500, request.signal)
      current = await replicateRequest(`predictions/${current.id}`, apiKey, {
        method: 'GET',
        signal: request.signal,
      })
    }
    if (current.status !== 'succeeded') throw new Error(current.error || 'O Replicate não conseguiu separar a bateria.')
    const drumsUrl = outputToDrumsUrl(current.output)
    if (!drumsUrl) throw new Error('O Demucs terminou sem retornar o stem de bateria.')
    const output = current.output && typeof current.output === 'object' && !Array.isArray(current.output) ? current.output : {}
    let accompanimentUrl = output.other || null
    try {
      accompanimentUrl = await mixAudioUrls([output.vocals, output.bass, output.other]) || accompanimentUrl
    } catch {
      // O stem de bateria continua utilizável mesmo quando algum stem auxiliar não permite CORS.
    }
    report(onProgress, 'Separação de bateria concluída.', 100)
    console.info(`[DrumMap][Replicate] Concluído. Payload${prepared.reduced ? ' reduzido' : ''}: ${(prepared.bytes / 1024 / 1024).toFixed(1)} MB.`)
    return { drumsUrl, accompanimentUrl }
  } catch (error) {
    if (request.wasTimeout()) {
      console.error('[DrumMap][Replicate] Timeout.', error)
      throw new Error('O isolamento da bateria excedeu o limite de 12 minutos. O processo foi interrompido; tente novamente.')
    }
    console.error('[DrumMap][Replicate] Falha.', error)
    throw error
  } finally {
    request.cleanup()
  }
}
