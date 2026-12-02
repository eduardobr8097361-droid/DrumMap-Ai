import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDrumPlayer, ZOOM_STEPS } from '../hooks/useDrumPlayer.js'
import { useSongMap } from '../hooks/useSongMap.js'
import { formatBytes, formatClock } from '../lib/format.js'
import { snapStep, snapTime } from '../lib/songMap.js'
import { analyzeAudioWithGemini, isolateDrumsWithReplicate } from '../lib/aiApi.js'
import BpmCard from './BpmCard.jsx'
import AiToolsPanel from './AiToolsPanel.jsx'
import LoopPanel from './LoopPanel.jsx'
import SongMapPanel from './SongMapPanel.jsx'
import TransportPanel from './TransportPanel.jsx'
import WaveRuler from './WaveRuler.jsx'
import { CloseIcon, FileIcon, FitIcon, MinusIcon, PlusIcon, UploadIcon } from './Icons.jsx'

function defaultBlockLength(duration, bpm) {
  const eightBars = bpm ? (60 / bpm) * 8 : 8
  return Math.min(eightBars, Math.max(2, duration * 0.15))
}

export default function StudioPlayer({ track, onReplace, onClose, settings }) {
  const waveRef = useRef(null)
  const rulerRef = useRef(null)
  const mapRef = useRef(null)
  const player = useDrumPlayer({ containerRef: waveRef, rulerRef, mapRef })
  const map = useSongMap({ duration: player.duration, storageKey: track.key })
  const [bpm, setBpm] = useState(null)
  const [addMode, setAddMode] = useState(false)
  const [exportState, setExportState] = useState('idle')
  const [notice, setNotice] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [analysisState, setAnalysisState] = useState('idle')
  const [isolationState, setIsolationState] = useState('idle')
  const [isolationMessage, setIsolationMessage] = useState('')
  const [isolatedUrl, setIsolatedUrl] = useState(null)
  const [accompanimentUrl, setAccompanimentUrl] = useState(null)
  const [sourceMode, setSourceMode] = useState('original')

  const { load, togglePlay, skip, setPointA, setPointB, toggleLoop, setClickHandler } = player
  const { addBlock, selectBlock, clearMap, removeBlock, updateBlock } = map

  useEffect(() => {
    if (track?.url) load(track.url)
  }, [track?.url, load])

  useEffect(() => {
    if (sourceMode === 'drums' && isolatedUrl) load(isolatedUrl)
    if (sourceMode === 'accompaniment' && accompanimentUrl) load(accompanimentUrl)
    if (sourceMode === 'original' && track?.url) load(track.url)
  }, [accompanimentUrl, isolatedUrl, sourceMode, track?.url, load])

  useEffect(() => {
    setAddMode(false)
    setNotice(null)
    setAnalysis(null)
    setAnalysisState('idle')
    setIsolationState('idle')
    setIsolatedUrl(null)
    setAccompanimentUrl(null)
    setSourceMode('original')
  }, [track?.url, clearMap])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  // Clicking the waveform in "add" mode drops a new block at that instant.
  useEffect(() => {
    if (!addMode) {
      setClickHandler(null)
      return
    }
    setClickHandler((time) => {
      const step = snapStep(bpm)
      const start = Math.min(player.duration, snapTime(time, step))
      const end = Math.min(player.duration, start + defaultBlockLength(player.duration, bpm))
      const block = addBlock(start, Math.max(start + 0.5, end))
      if (block) {
        setNotice('Bloco criado — ajuste seção, dinâmica e tags abaixo.')
      } else {
        setNotice('Não há espaço livre nesse ponto: edite ou exclua um bloco vizinho.')
      }
      setAddMode(false)
    })
    return () => setClickHandler(null)
  }, [addMode, addBlock, bpm, player.duration, setClickHandler])

  const toggleAddMode = useCallback(() => {
    setAddMode((current) => {
      const next = !current
      if (next) player.setSelectionMode(false)
      return next
    })
  }, [player])

  const handleDuplicate = useCallback(
    (id) => {
      const source = map.blocks.find((block) => block.id === id)
      if (!source) return
      const length = source.end - source.start
      const copy = { section: source.section, dynamics: source.dynamics, level: source.level, tags: source.tags }
      const after = addBlock(source.end, source.end + length, copy)
      if (after) {
        setNotice('Bloco duplicado em seguida.')
        return
      }
      const before = addBlock(source.start - length, source.start, copy)
      setNotice(before ? 'Bloco duplicado antes deste.' : 'Sem espaço livre para duplicar.')
    },
    [addBlock, map.blocks],
  )

  const handleClear = useCallback(() => {
    if (!map.blocks.length) return
    if (window.confirm(`Excluir os ${map.blocks.length} blocos do mapa?`)) {
      clearMap()
      setAddMode(false)
    }
  }, [clearMap, map.blocks.length])

  const handleExport = useCallback(async () => {
    if (!map.blocks.length || exportState === 'busy') return
    setExportState('busy')
    try {
      const { exportSongMapPdf } = await import('../lib/exportMapPdf.js')
      exportSongMapPdf({
        trackName: track.name,
        duration: player.duration,
        bpm,
        blocks: map.blocks,
      })
      setExportState('idle')
      setNotice('PDF gerado com o mapa da música.')
    } catch (error) {
      console.error(error)
      setExportState('error')
      setNotice('Não foi possível gerar o PDF. Tente novamente.')
    }
  }, [bpm, exportState, map.blocks, player.duration, track.name])

  useEffect(() => {
    if (exportState !== 'error') return undefined
    const timer = window.setTimeout(() => setExportState('idle'), 4000)
    return () => window.clearTimeout(timer)
  }, [exportState])

  useEffect(() => {
    const onKeyDown = (event) => {
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (event.metaKey || event.ctrlKey || event.altKey) return

      if (event.code === 'Space') {
        event.preventDefault()
        togglePlay()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        skip(5)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        skip(-5)
      } else if (event.key.toLowerCase() === 'a') {
        setPointA()
      } else if (event.key.toLowerCase() === 'b') {
        setPointB()
      } else if (event.key.toLowerCase() === 'l') {
        toggleLoop()
      } else if (event.key.toLowerCase() === 'm') {
        toggleAddMode()
      } else if (event.key === 'Escape') {
        setAddMode(false)
        selectBlock(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [togglePlay, skip, setPointA, setPointB, toggleLoop, toggleAddMode, selectBlock])

  const handleBpmChange = useCallback((value) => setBpm(value), [])

  const handleAnalyze = useCallback(async () => {
    if (!track.file || !settings?.geminiKey || analysisState === 'busy') return
    setAnalysisState('busy')
    setNotice('Gemini analisando gênero, compasso, seções e arranjos…')
    try {
      const result = await analyzeAudioWithGemini({
        file: track.file,
        apiKey: settings.geminiKey,
        duration: player.duration,
      })
      setAnalysis(result)
      if (result.bpm) setBpm(result.bpm)
      map.replaceBlocks(result.blocks)
      setAnalysisState('done')
      setNotice(`${result.blocks.length} blocos criados pela IA. Revise os tempos e as tags.`)
    } catch (error) {
      console.error(error)
      setAnalysisState('error')
      setNotice(error.message || 'A análise Gemini falhou.')
    }
  }, [analysisState, map, player.duration, settings?.geminiKey, track.file])

  const handleIsolate = useCallback(async () => {
    if (!track.file || !settings?.replicateToken || isolationState === 'busy') return
    setIsolationState('busy')
    setIsolationMessage('enviando áudio ao Replicate…')
    setNotice('Demucs está separando a bateria. Isso pode levar alguns minutos.')
    try {
      const stems = await isolateDrumsWithReplicate({
        file: track.file,
        apiKey: settings.replicateToken,
        onProgress: setIsolationMessage,
      })
      setIsolatedUrl(stems.drumsUrl)
      setAccompanimentUrl(stems.accompanimentUrl)
      setIsolationState('ready')
      setSourceMode(stems.accompanimentUrl ? 'accompaniment' : 'drums')
      setNotice('Stem de bateria pronto e carregado no player.')
    } catch (error) {
      console.error(error)
      setIsolationState('error')
      setNotice(error.message || 'O isolamento da bateria falhou.')
    }
  }, [isolationState, settings?.replicateToken, track.file])

  const handleSourceMode = useCallback((mode) => {
    if (mode === 'drums' && !isolatedUrl) return
    if (mode === 'accompaniment' && !accompanimentUrl) return
    setSourceMode(mode)
  }, [accompanimentUrl, isolatedUrl])

  const extension = track.name.split('.').pop()?.toUpperCase() ?? 'ÁUDIO'
  const zoomLabel = player.zoomIndex === 0 ? 'ajuste' : `${ZOOM_STEPS[player.zoomIndex]}x`
  const exportLabel = useMemo(() => {
    if (exportState === 'busy') return 'Gerando…'
    if (exportState === 'error') return 'Erro — tentar'
    return 'Exportar PDF'
  }, [exportState])

  return (
    <section className="rise-in space-y-4">
      <div className="panel flex flex-wrap items-center gap-3 px-3.5 py-3 sm:px-4">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-vu-500/25 bg-vu-500/10 text-vu-400">
          <FileIcon className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-mist-100" title={track.name}>
            {track.name}
          </p>
          <p className="mt-0.5 font-mono text-[0.64rem] uppercase tracking-[0.12em] text-mist-400">
            {extension} · {formatBytes(track.size)} · {formatClock(player.duration, 0)}
          </p>
        </div>
        <button type="button" onClick={onReplace} className="btn px-3 py-1.5 text-[0.75rem]">
          <UploadIcon className="h-3.5 w-3.5" />
          Trocar faixa
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar faixa"
          className="btn h-9 w-9 p-0"
        >
          <CloseIcon />
        </button>
      </div>

      <div className="panel p-3 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="panel-label">Forma de onda</span>
            {player.selectMode && (
              <span className="chip border-vu-500/40 bg-vu-500/10 text-vu-300">
                arraste para marcar A-B
              </span>
            )}
            {addMode && (
              <span className="chip border-vu-500/50 bg-vu-500/15 text-vu-300">
                clique na onda para criar um bloco
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border border-white/10 bg-white/[0.03] p-0.5">
              <button
                type="button"
                onClick={player.zoomOut}
                disabled={player.zoomIndex === 0}
                className="grid h-7 w-7 place-items-center rounded-md text-mist-300 transition hover:bg-white/8 hover:text-mist-100 disabled:opacity-30"
                aria-label="Diminuir zoom"
              >
                <MinusIcon />
              </button>
              <span className="w-12 text-center font-mono text-[0.66rem] text-mist-300">
                {zoomLabel}
              </span>
              <button
                type="button"
                onClick={player.zoomIn}
                disabled={player.zoomIndex === ZOOM_STEPS.length - 1}
                className="grid h-7 w-7 place-items-center rounded-md text-mist-300 transition hover:bg-white/8 hover:text-mist-100 disabled:opacity-30"
                aria-label="Aumentar zoom"
              >
                <PlusIcon />
              </button>
            </div>
            <button
              type="button"
              onClick={player.resetZoom}
              disabled={player.zoomIndex === 0}
              className="btn px-2.5 py-1.5 text-[0.7rem]"
              title="Ajustar onda à largura"
              aria-label="Ajustar onda à largura"
            >
              <FitIcon className="h-3.5 w-3.5" />
              Ajustar
            </button>
          </div>
        </div>

        <div className="relative">
          <WaveRuler duration={player.duration} pxPerSec={player.pxPerSec} stripRef={rulerRef} />
          <div className={['wave-shell', addMode ? 'wave-add-mode' : ''].join(' ')}>
            <div ref={waveRef} className="wave-inner" />
          </div>

          {!player.ready && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-xl bg-studio-900/60 backdrop-blur-[1px]">
              <span className="flex items-center gap-2 rounded-full border border-white/10 bg-studio-850/90 px-3 py-1.5 font-mono text-[0.68rem] text-mist-300">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/20 border-t-vu-500" />
                decodificando áudio…
              </span>
            </div>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[0.64rem] text-mist-400">
          <span className="tabular-nums">
            {formatClock(player.currentTime)} / {formatClock(player.duration)}
          </span>
          <span className="hidden sm:inline">
            Espaço play/pause · ←/→ 5s · A/B marcar · L loop · M criar bloco
          </span>
        </div>
      </div>

      <SongMapPanel
        duration={player.duration}
        bpm={bpm}
        blocks={map.blocks}
        selected={map.selected}
        currentTime={player.currentTime}
        pxPerSec={player.pxPerSec}
        stripRef={mapRef}
        addMode={addMode}
        onToggleAddMode={toggleAddMode}
        onSelect={selectBlock}
        onAdd={(start, end) => addBlock(start, end)}
        onUpdate={updateBlock}
        onRemove={removeBlock}
        onDuplicate={handleDuplicate}
        onClear={handleClear}
        onSeek={player.seek}
        onExport={handleExport}
        exportLabel={exportLabel}
        exportBusy={exportState === 'busy'}
        exportError={exportState === 'error'}
      />

      <AiToolsPanel
        analysis={analysis}
        analysisState={analysisState}
        isolationState={isolationState}
        sourceMode={sourceMode}
        hasGeminiKey={Boolean(settings?.geminiKey)}
        hasReplicateToken={Boolean(settings?.replicateToken)}
        onAnalyze={handleAnalyze}
        onIsolate={handleIsolate}
        onSourceMode={handleSourceMode}
        isolationMessage={isolationMessage}
      />

      {notice && (
        <p
          role="status"
          className="rise-in rounded-xl border border-vu-500/25 bg-vu-500/8 px-3 py-2 text-[0.72rem] text-vu-200"
        >
          {notice}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <TransportPanel
          playing={player.playing}
          currentTime={player.currentTime}
          duration={player.duration}
          speed={player.speed}
          ready={player.ready}
          onTogglePlay={player.togglePlay}
          onSkip={player.skip}
          onRestart={player.restart}
          onSpeed={player.setSpeed}
        />
        <LoopPanel
          loop={player.loop}
          selectMode={player.selectMode}
          bpm={bpm}
          onToggleSelect={() => {
            setAddMode(false)
            player.setSelectionMode(!player.selectMode)
          }}
          onSetA={player.setPointA}
          onSetB={player.setPointB}
          onToggleLoop={player.toggleLoop}
          onClear={player.clearLoop}
        />
        <BpmCard track={track} onBpmChange={handleBpmChange} />
      </div>
    </section>
  )
}
