import { useCallback, useEffect, useRef, useState } from 'react'
import { LogoMark, Wordmark } from './components/Logo.jsx'
import StudioPlayer from './components/StudioPlayer.jsx'
import UploadPanel from './components/UploadPanel.jsx'
import SettingsPanel from './components/SettingsPanel.jsx'
import { useAiSettings } from './hooks/useAiSettings.js'
import { SettingsIcon } from './components/Icons.jsx'

const MAX_BYTES = 150 * 1024 * 1024
const AUDIO_EXTENSIONS = ['mp3', 'wav', 'wave']
const AUDIO_MIMES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/vnd.wave',
  'audio/x-pn-wav',
]

function validateFile(file) {
  if (!file) return 'Nenhum arquivo selecionado.'
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const byExtension = AUDIO_EXTENSIONS.includes(extension)
  const byMime = AUDIO_MIMES.includes((file.type || '').toLowerCase())
  if (!byExtension && !byMime) {
    return `Formato não suportado (${extension ? `.${extension}` : 'desconhecido'}). Use MP3 ou WAV.`
  }
  if (file.size > MAX_BYTES) {
    return 'Arquivo muito grande. O limite é 150 MB.'
  }
  if (file.size < 1024) {
    return 'Arquivo vazio ou corrompido.'
  }
  return null
}

export default function App() {
  const [track, setTrack] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { settings, update: updateSettings, clear: clearSettings } = useAiSettings()
  const objectUrlRef = useRef(null)
  const replaceInputRef = useRef(null)
  const dragDepthRef = useRef(0)

  const handleFile = useCallback((file) => {
    const problem = validateFile(file)
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    setLoading(true)
    try {
      // O player usa o Object URL diretamente. Evite criar uma segunda cópia
      // do áudio inteiro na memória antes de o WaveSurfer começar.
      const url = URL.createObjectURL(file)
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = url
      console.info(`[DrumMap][Arquivo] Object URL criado para ${file.name} (${file.size} bytes).`)
      setTrack({
        name: file.name,
        size: file.size,
        url,
        file,
        key: `${file.name}-${file.lastModified}-${file.size}`,
      })
    } catch (error) {
      console.error('[DrumMap][Arquivo] Falha ao criar Object URL.', error)
      setError('Não foi possível ler o arquivo. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    }
  }, [])

  // Page-wide drag & drop so a new file can be dropped anywhere.
  useEffect(() => {
    const hasFiles = (event) => Array.from(event.dataTransfer?.types ?? []).includes('Files')

    const onDragEnter = (event) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      dragDepthRef.current += 1
      setDragging(true)
    }
    const onDragOver = (event) => {
      if (!hasFiles(event)) return
      event.preventDefault()
    }
    const onDragLeave = (event) => {
      if (!hasFiles(event)) return
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) setDragging(false)
    }
    const onDrop = (event) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      dragDepthRef.current = 0
      setDragging(false)
      const file = event.dataTransfer?.files?.[0]
      if (file) handleFile(file)
    }

    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [handleFile])

  const closeTrack = useCallback(() => {
    setTrack(null)
    setError(null)
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
  }, [])

  return (
    <div className="relative min-h-screen">
      <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-5 sm:px-6 sm:pt-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4 sm:mb-8">
          <div className="flex items-center gap-3">
            <LogoMark className="h-11 w-11 shrink-0" />
            <div>
              <Wordmark />
              <p className="mt-0.5 font-mono text-[0.58rem] uppercase tracking-[0.22em] text-mist-400">
                Estúdio de prática para bateristas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="chip hidden sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-signal-500" aria-hidden="true" />
              áudio local · APIs sob demanda
            </span>
            <button type="button" onClick={() => setSettingsOpen(true)} className="btn px-2.5 py-1.5 text-[0.7rem]" aria-label="Abrir configurações">
              <SettingsIcon className="h-3.5 w-3.5" />
              Configurações
            </button>
          </div>
        </header>

        <main>
          {track ? (
            <StudioPlayer
              track={track}
              onReplace={() => replaceInputRef.current?.click()}
              onClose={closeTrack}
              settings={settings}
            />
          ) : (
            <UploadPanel
              onFile={handleFile}
              loading={loading}
              error={error}
              onDismissError={() => setError(null)}
            />
          )}
        </main>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-4 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-mist-400/70">
          <span>DrumMap AI · fase 3 · mapa assistido por IA</span>
          <span>wavesurfer.js · Gemini · Replicate · jsPDF</span>
        </footer>
      </div>

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-studio-950/80 p-6 backdrop-blur-sm">
          <div className="rounded-2xl border-2 border-dashed border-vu-500/70 bg-studio-900/80 px-10 py-8 text-center shadow-[0_30px_80px_-30px_rgba(255,178,36,0.6)]">
            <p className="font-display text-xl font-semibold text-vu-300">Solte para carregar</p>
            <p className="mt-1 text-sm text-mist-400">MP3 ou WAV · processado no seu navegador</p>
          </div>
        </div>
      )}

      <input
        ref={replaceInputRef}
        type="file"
        accept=".mp3,.wav,.wave,audio/mpeg,audio/wav,audio/x-wav"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) handleFile(file)
          event.target.value = ''
        }}
      />
      {settingsOpen && (
        <SettingsPanel
          settings={settings}
          onUpdate={updateSettings}
          onClear={clearSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}
