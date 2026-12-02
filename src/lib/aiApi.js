import { ARRANGEMENT_TAGS, DYNAMICS, SECTIONS } from './songMap.js'

export const GEMINI_MODEL = 'gemini-2.5-flash'
export const REPLICATE_DEMUCS_VERSION =
  'cjwbw/demucs:25a173108cff36ef9f80f854c162d01df9e6528be175794b81158fa03836d953'
export const INLINE_AUDIO_LIMIT = 14 * 1024 * 1024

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

function toDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Não foi possível preparar o áudio para a análise.'))
    reader.onload = () => resolve(reader.result)
    reader.readAsDataURL(file)
  })
}

function apiError(response, payload) {
  const message = payload?.error?.message || payload?.message || `HTTP ${response.status}`
  return new Error(message)
}

export async function analyzeAudioWithGemini({ file, apiKey, duration }) {
  if (!apiKey) throw new Error('Informe sua chave do Google Gemini em Configurações.')
  if (file.size > INLINE_AUDIO_LIMIT) {
    throw new Error('Para análise direta no Gemini, use um arquivo de até 14 MB. A faixa carregada é maior.')
  }

  const dataUrl = await toDataUrl(file)
  const comma = dataUrl.indexOf(',')
  const data = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  const mimeType = file.type || (file.name.toLowerCase().endsWith('.wav') ? 'audio/wav' : 'audio/mpeg')
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: `${prompt}\nDuração conhecida pelo player: ${duration.toFixed(2)} segundos.` },
              { inline_data: { mime_type: mimeType, data } },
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
  return normalizeAnalysis(parsed, duration)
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

export async function isolateDrumsWithReplicate({ file, apiKey, onProgress }) {
  if (!apiKey) throw new Error('Informe seu token do Replicate em Configurações.')
  if (file.size > 256 * 1024) {
    throw new Error('O isolamento direto no navegador aceita arquivos de até 256 KB. Use uma faixa menor ou um backend/proxy para arquivos grandes.')
  }
  const dataUrl = await toDataUrl(file)
  onProgress?.('enviando áudio ao Replicate…')
  const prediction = await replicateRequest('predictions', apiKey, {
    method: 'POST',
    headers: { Prefer: 'wait=5' },
    body: JSON.stringify({
      version: REPLICATE_DEMUCS_VERSION,
      input: { audio: dataUrl },
    }),
  })
  let current = prediction
  while (current.status === 'starting' || current.status === 'processing') {
    onProgress?.(current.status === 'starting' ? 'iniciando Demucs…' : 'separando bateria…')
    await new Promise((resolve) => window.setTimeout(resolve, 2500))
    current = await replicateRequest(`predictions/${current.id}`, apiKey, { method: 'GET' })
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
  return { drumsUrl, accompanimentUrl }
}
