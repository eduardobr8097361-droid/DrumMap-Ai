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
  const [analysisMessage, setAnalysisMessage] = useState('')
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [isolationState, setIsolationState] = useState('idle')
  const [isolationMessage, setIsolationMessage] = useState('')
  const [isolatedUrl, setIsolatedUrl] = useState(null)
  const [accompanimentUrl, setAccompanimentUrl] = useState(null)
  const [sourceMode, setSourceMode] = useState('original')
  const analysisAbortRef = useRef(null)
  const isolationAbortRef = useRef(null)

  const { load, togglePlay, skip, setPointA, setPointB, toggleLoop, setClickHandler } = player
  const { addBlock, selectBlock, clearMap, removeBlock, updateBlock } = map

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
    setAnalysisMessage('')
    setAnalysisProgress(0)
    setIsolationState('idle')
    setIsolationMessage('')
    setIsolatedUrl(null)
    setAccompanimentUrl(null)
    setSourceMode('original')
    analysisAbortRef.current?.abort(new DOMException('Análise cancelada ao trocar a faixa.', 'AbortError'))
    isolationAbortRef.current?.abort(new DOMException('Isolamento cancelado ao trocar a faixa.', 'AbortError'))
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
    if (!track.file || !settings?.geminiKey || analysisState === 'busy' || !player.ready) return
    const controller = new AbortController()
    analysisAbortRef.current = controller
    setAnalysisState('busy')
    setAnalysisMessage('Lendo arquivo local…')
    setAnalysisProgress(0)
    setNotice('Gemini analisando gênero, compasso, seções e arranjos…')
    try {
      const result = await analyzeAudioWithGemini({
        file: track.file,
        apiKey: settings.geminiKey,
        duration: player.duration,
        signal: controller.signal,
        onProgress: (message, progress) => {
          setAnalysisMessage(message)
          if (Number.isFinite(progress)) setAnalysisProgress(progress)
        },
      })
      setAnalysis(result)
      if (result.bpm) setBpm(result.bpm)
      map.replaceBlocks(result.blocks)
      setAnalysisState('done')
      setAnalysisMessage('Mapa recebido e validado.')
      setAnalysisProgress(100)
      setNotice(`${result.blocks.length} blocos criados pela IA. Revise os tempos e as tags.`)
    } catch (error) {
      if (controller.signal.aborted) {
        setAnalysisState('cancelled')
        setAnalysisMessage('Análise cancelada pelo usuário.')
        setAnalysisProgress(0)
        setNotice('Análise IA cancelada.')
        return
      }
      console.error('[DrumMap][Gemini] Erro exibido na interface.', error)
      setAnalysisState('error')
      setAnalysisMessage(error.message || 'A análise Gemini falhou.')
      setNotice(error.message || 'A análise Gemini falhou.')
    } finally {
      if (analysisAbortRef.current === controller) analysisAbortRef.current = null
    }
  }, [analysisState, map, player.duration, player.ready, settings?.geminiKey, track.file])

  const handleCancelAnalyze = useCallback(() => {
    analysisAbortRef.current?.abort(new DOMException('Análise cancelada pelo usuário.', 'AbortError'))
  }, [])

  const handleIsolate = useCallback(async () => {
    if (!track.file || !settings?.replicateToken || isolationState === 'busy' || !player.ready) return
    const controller = new AbortController()
    isolationAbortRef.current = controller
    setIsolationState('busy')
    setIsolationMessage('Lendo arquivo local…')
    setNotice('Demucs está separando a bateria. Isso pode levar alguns minutos.')
    try {
      const stems = await isolateDrumsWithReplicate({
        file: track.file,
        apiKey: settings.replicateToken,
        duration: player.duration,
        signal: controller.signal,
        onProgress: (message) => setIsolationMessage(message),
      })
      setIsolatedUrl(stems.drumsUrl)
      setAccompanimentUrl(stems.accompanimentUrl)
      setIsolationState('ready')
      setSourceMode(stems.accompanimentUrl ? 'accompaniment' : 'drums')
      setNotice('Stem de bateria pronto e carregado no player.')
    } catch (error) {
      if (controller.signal.aborted) {
        setIsolationState('cancelled')
        setIsolationMessage('Isolamento cancelado pelo usuário.')
        setNotice('Isolamento da bateria cancelado.')
        return
      }
      console.error('[DrumMap][Replicate] Erro exibido na interface.', error)
      setIsolationState('error')
      setIsolationMessage(error.message || 'O isolamento da bateria falhou.')
      setNotice(error.message || 'O isolamento da bateria falhou.')
    } finally {
      if (isolationAbortRef.current === controller) isolationAbortRef.current = null
    }
  }, [isolationState, player.duration, player.ready, settings?.replicateToken, track.file])

  const handleCancelIsolate = useCallback(() => {
    isolationAbortRef.current?.abort(new DOMException('Isolamento cancelado pelo usuário.', 'AbortError'))
  }, [])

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
            <div className="absolute inset-0 grid place-items-center rounded-xl bg-studio-900/70 p-4 backdrop-blur-[1px]">
              <div className="w-full max-w-sm rounded-xl border border-white/10 bg-studio-850/95 px-4 py-3 shadow-xl">
                <div className="flex items-start gap-3">
                  {player.loadState === 'loading' && <span className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/20 border-t-vu-500" />}
                  {player.loadState === 'error' && <span className="mt-0.5 grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full bg-alert-500/25 font-mono text-[0.6rem] font-bold text-alert-500">!</span>}
                  {player.loadState === 'cancelled' && <span className="mt-0.5 grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full bg-white/10 font-mono text-[0.6rem] text-mist-300">×</span>}
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[0.7rem] text-mist-200">{player.loadMessage || 'Preparando áudio…'}</p>
                    {player.loadState === 'loading' && (
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-vu-500 transition-[width] duration-200" style={{ width: `${Math.max(4, player.loadPercent)}%` }} />
                      </div>
                    )}
                    {player.loadState === 'loading' && <p className="mt-1 font-mono text-[0.58rem] text-mist-400">A decodificação pode levar alguns segundos em WAV longo.</p>}
                  </div>
                </div>
                {player.loadState === 'loading' && (
                  <button type="button" onClick={player.cancelLoad} className="btn mt-3 w-full border-alert-500/30 px-2.5 py-1.5 text-[0.68rem] text-alert-300">
                    Cancelar carregamento
                  </button>
                )}
                {(player.loadState === 'error' || player.loadState === 'cancelled') && (
                  <button type="button" onClick={() => load(track.url)} className="btn mt-3 w-full px-2.5 py-1.5 text-[0.68rem]">
                    Tentar novamente
                  </button>
                )}
              </div>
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
        analysisMessage={analysisMessage}
        analysisProgress={analysisProgress}
        isolationState={isolationState}
        sourceMode={sourceMode}
        hasGeminiKey={Boolean(settings?.geminiKey)}
        hasReplicateToken={Boolean(settings?.replicateToken)}
        onAnalyze={handleAnalyze}
        onCancelAnalyze={handleCancelAnalyze}
        onIsolate={handleIsolate}
        onCancelIsolate={handleCancelIsolate}
        onSourceMode={handleSourceMode}
        isolationMessage={isolationMessage}
        canProcess={player.ready}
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
