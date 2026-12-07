import { useCallback, useEffect, useRef, useState } from 'react'
import WaveSurfer from 'wavesurfer.js'
import RegionsPlugin from 'wavesurfer.js/dist/plugins/regions.esm.js'

export const ZOOM_STEPS = [1, 2, 4, 8, 16, 32]
export const SPEED_MIN = 0.5
export const SPEED_MAX = 1.5
export const SPEED_PRESETS = [0.5, 0.75, 1, 1.25, 1.5]

const LOOP_COLOR = 'rgba(255, 178, 36, 0.14)'
const LOOP_COLOR_ACTIVE = 'rgba(255, 178, 36, 0.12)'
const MIN_LOOP_LENGTH = 0.25

const emptyLoop = () => ({ start: null, end: null, enabled: false })

/**
 * Owns the wavesurfer instance: waveform, zoom, A-B loop, speed and transport.
 * `rulerRef` is the strip of the time ruler; it is translated imperatively so
 * scrolling stays perfectly in sync with the waveform.
 */
export function useDrumPlayer({ containerRef, rulerRef, mapRef }) {
  const waveRef = useRef(null)
  const regionsRef = useRef(null)
  const regionRef = useRef(null)
  const loadControllerRef = useRef(null)
  const dragSelectionOffRef = useRef(null)
  const clickHandlerRef = useRef(null)
  const loopRef = useRef(emptyLoop())
  const zoomRef = useRef(0)
  const syncingRef = useRef(false)
  const lastTimeRef = useRef(0)

  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [speed, setSpeedState] = useState(1)
  const [zoomIndex, setZoomIndex] = useState(0)
  const [pxPerSec, setPxPerSec] = useState(0)
  const [loop, setLoop] = useState(emptyLoop)
  const [selectMode, setSelectMode] = useState(false)
  const [loadState, setLoadState] = useState('idle')
  const [loadPercent, setLoadPercent] = useState(0)
  const [loadMessage, setLoadMessage] = useState('')

  const commitLoop = useCallback((next) => {
    loopRef.current = next
    setLoop(next)
  }, [])

  const applyStripTransform = useCallback(
    (scroll) => {
      const transform = `translate3d(${-scroll}px, 0, 0)`
      if (rulerRef.current) rulerRef.current.style.transform = transform
      if (mapRef.current) mapRef.current.style.transform = transform
    },
    [mapRef, rulerRef],
  )

  const syncRuler = useCallback(() => {
    const ws = waveRef.current
    const container = containerRef.current
    if (!ws || !container) return
    const width = container.clientWidth || 0
    const total = ws.getDuration() || 0
    const scale = ZOOM_STEPS[zoomRef.current] ?? 1
    const nextPxPerSec = total > 0 && width > 0 ? (width / total) * scale : 0
    setPxPerSec(nextPxPerSec)
    const scroll = ws.renderer?.getScroll?.() ?? 0
    applyStripTransform(scroll)
  }, [applyStripTransform, containerRef])

  // Create the instance once the container exists.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined

    const regions = RegionsPlugin.create()
    const height = window.matchMedia('(min-width: 768px)').matches ? 168 : 112
    const ws = WaveSurfer.create({
      container,
      height,
      waveColor: '#46505f',
      progressColor: '#ffb224',
      cursorColor: '#ffe6b0',
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      // Oito kHz preserva os transientes úteis para estudo e reduz a memória
      // necessária para desenhar faixas longas no navegador.
      sampleRate: 8000,
      normalize: false,
      backend: 'WebAudio',
      autoScroll: true,
      autoCenter: true,
      dragToSeek: true,
      plugins: [regions],
    })

    waveRef.current = ws
    regionsRef.current = regions

    const offReady = ws.on('ready', () => {
      console.info(`[DrumMap][Player] Áudio pronto: ${ws.getDuration().toFixed(2)} s.`)
      setDuration(ws.getDuration())
      setReady(true)
      setLoadState('ready')
      setLoadPercent(100)
      setLoadMessage('Áudio pronto para reprodução.')
      setCurrentTime(0)
      syncRuler()
    })
    const offLoading = ws.on('loading', (percent) => {
      const nextPercent = Math.max(0, Math.min(100, Number(percent) || 0))
      if (nextPercent === 0 || nextPercent >= 100 || nextPercent % 10 === 0) {
        console.info(`[DrumMap][Player] Leitura local: ${nextPercent}%`)
      }
      setLoadState('loading')
      setLoadPercent(nextPercent)
      setLoadMessage(nextPercent >= 100 ? 'Decodificando áudio…' : `Lendo arquivo local… ${nextPercent}%`)
    })
    const offDecode = ws.on('decode', () => {
      console.info('[DrumMap][Player] Decodificação concluída; renderizando waveform.')
      setLoadState('loading')
      setLoadPercent(100)
      setLoadMessage('Renderizando a forma de onda…')
    })
    const offError = ws.on('error', (error) => {
      if (loadControllerRef.current?.signal.aborted) return
      console.error('[DrumMap][Player] Erro de carregamento/decodificação.', error)
      setLoadState('error')
      setLoadMessage(error?.message || 'Não foi possível decodificar este áudio.')
      setReady(false)
    })
    const offPlay = ws.on('play', () => setPlaying(true))
    const offPause = ws.on('pause', () => setPlaying(false))
    const offFinish = ws.on('finish', () => {
      setPlaying(false)
      if (loopRef.current.enabled && loopRef.current.start != null) {
        ws.setTime(loopRef.current.start)
        ws.play()
      }
    })
    const offTime = ws.on('timeupdate', (time) => {
      const { enabled, start, end } = loopRef.current
      if (enabled && start != null && end != null && time >= end - 0.02) {
        ws.setTime(start)
        lastTimeRef.current = start
        setCurrentTime(start)
        return
      }
      if (Math.abs(time - lastTimeRef.current) >= 0.04) {
        lastTimeRef.current = time
        setCurrentTime(time)
      }
    })
    const offScroll = ws.on('scroll', () => {
      const scroll = ws.renderer?.getScroll?.() ?? 0
      applyStripTransform(scroll)
    })
    const offZoom = ws.on('zoom', syncRuler)
    const offResize = ws.on('resize', syncRuler)
    const offClick = ws.on('click', (relativeX) => {
      if (!clickHandlerRef.current) return
      clickHandlerRef.current(relativeX * ws.getDuration())
    })

    const offCreated = regions.on('region-created', (region) => {
      if (syncingRef.current) return
      regions.getRegions().forEach((other) => {
        if (other !== region) other.remove()
      })
      region.setOptions({ color: LOOP_COLOR_ACTIVE, drag: true, resize: true })
      regionRef.current = region
      commitLoop({
        start: region.start,
        end: region.end,
        enabled: region.end - region.start >= MIN_LOOP_LENGTH,
      })
      setSelectMode(false)
    })
    const offUpdated = regions.on('region-updated', (region) => {
      if (syncingRef.current) return
      commitLoop({
        start: region.start,
        end: region.end,
        enabled: region.end - region.start >= MIN_LOOP_LENGTH,
      })
    })
    const offRemoved = regions.on('region-removed', (region) => {
      if (syncingRef.current) return
      if (regionRef.current === region) {
        regionRef.current = null
        commitLoop(emptyLoop())
      }
    })

    return () => {
      offReady()
      offLoading()
      offDecode()
      offError()
      offPlay()
      offPause()
      offFinish()
      offTime()
      offScroll()
      offZoom()
      offResize()
      offClick()
      offCreated()
      offUpdated()
      offRemoved()
      ws.destroy()
      loadControllerRef.current?.abort()
      loadControllerRef.current = null
      waveRef.current = null
      regionsRef.current = null
      regionRef.current = null
    }
  }, [applyStripTransform, commitLoop, containerRef, syncRuler])

  // Re-sync the ruler when the layout width changes.
  useEffect(() => {
    const container = containerRef.current
    if (!container || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => syncRuler())
    observer.observe(container)
    return () => observer.disconnect()
  }, [containerRef, syncRuler])

  // The ruler element only exists after the first render with a duration.
  useEffect(() => {
    if (!ready) return undefined
    const frame = requestAnimationFrame(() => syncRuler())
    return () => cancelAnimationFrame(frame)
  }, [ready, duration, pxPerSec, syncRuler])

  /** Creates or updates the visible A-B region without echoing back into state. */
  const paintRegion = useCallback((start, end) => {
    const regions = regionsRef.current
    if (!regions) return
    syncingRef.current = true
    regions.getRegions().forEach((region) => region.remove())
    regionRef.current = null
    if (start != null && end != null && end - start >= MIN_LOOP_LENGTH) {
      regionRef.current = regions.addRegion({
        start,
        end,
        color: LOOP_COLOR_ACTIVE,
        drag: true,
        resize: true,
        minLength: MIN_LOOP_LENGTH,
      })
    }
    syncingRef.current = false
  }, [])

  const load = useCallback(
    (url) => {
      const ws = waveRef.current
      if (!ws) return
      loadControllerRef.current?.abort()
      const controller = new AbortController()
      loadControllerRef.current = controller
      console.info('[DrumMap][Player] Iniciando leitura do Object URL.')
      setReady(false)
      setLoadState('loading')
      setLoadPercent(0)
      setLoadMessage('Lendo arquivo local…')
      setPlaying(false)
      setCurrentTime(0)
      lastTimeRef.current = 0
      zoomRef.current = 0
      setZoomIndex(0)
      setSelectMode(false)
      commitLoop(emptyLoop())
      if (regionsRef.current) regionsRef.current.clearRegions()
      regionRef.current = null
      ws.setOptions({ fetchParams: { signal: controller.signal } })
      ws.load(url).catch((error) => {
        if (controller.signal.aborted) return
        setLoadState('error')
        setLoadMessage(error?.message || 'Não foi possível carregar o áudio.')
        setReady(false)
      })
    },
    [commitLoop],
  )

  const cancelLoad = useCallback(() => {
    const controller = loadControllerRef.current
    if (!controller || ready) return
    controller.abort()
    console.info('[DrumMap][Player] Carregamento cancelado pelo usuário.')
    setLoadState('cancelled')
    setLoadMessage('Carregamento cancelado.')
    setLoadPercent(0)
    setReady(false)
    setPlaying(false)
  }, [ready])

  const togglePlay = useCallback(() => {
    const ws = waveRef.current
    if (!ws) return
    const { enabled, start, end } = loopRef.current
    if (!ws.isPlaying() && enabled && start != null) {
      const t = ws.getCurrentTime()
      if (t < start || t > (end ?? start)) ws.setTime(start)
    }
    ws.playPause()
  }, [])

  const seek = useCallback((time) => {
    const ws = waveRef.current
    if (!ws) return
    const max = ws.getDuration()
    const next = Math.min(Math.max(0, time), max)
    ws.setTime(next)
    lastTimeRef.current = next
    setCurrentTime(next)
  }, [])

  const skip = useCallback(
    (delta) => {
      const ws = waveRef.current
      if (!ws) return
      seek(ws.getCurrentTime() + delta)
    },
    [seek],
  )

  const restart = useCallback(() => seek(0), [seek])

  const setSpeed = useCallback((rate) => {
    const ws = waveRef.current
    const clamped = Math.min(SPEED_MAX, Math.max(SPEED_MIN, rate))
    setSpeedState(Math.round(clamped * 100) / 100)
    if (ws) ws.setPlaybackRate(clamped, true)
  }, [])

  const applyZoom = useCallback(
    (index) => {
      const ws = waveRef.current
      const container = containerRef.current
      if (!ws || !container) return
      const next = Math.min(ZOOM_STEPS.length - 1, Math.max(0, index))
      zoomRef.current = next
      setZoomIndex(next)
      const width = container.clientWidth || 800
      const fit = width / Math.max(0.001, ws.getDuration())
      ws.zoom(next === 0 ? 0 : fit * ZOOM_STEPS[next])
      syncRuler()
    },
    [containerRef, syncRuler],
  )

  const zoomIn = useCallback(() => applyZoom(zoomRef.current + 1), [applyZoom])
  const zoomOut = useCallback(() => applyZoom(zoomRef.current - 1), [applyZoom])
  const resetZoom = useCallback(() => applyZoom(0), [applyZoom])

  const setPointA = useCallback(() => {
    const ws = waveRef.current
    if (!ws) return
    const start = ws.getCurrentTime()
    const { end } = loopRef.current
    const validEnd = end != null && end - start >= MIN_LOOP_LENGTH ? end : null
    paintRegion(start, validEnd)
    commitLoop({ start, end: validEnd, enabled: Boolean(validEnd) })
  }, [commitLoop, paintRegion])

  const setPointB = useCallback(() => {
    const ws = waveRef.current
    if (!ws) return
    const current = ws.getCurrentTime()
    const { start } = loopRef.current
    if (start == null) {
      paintRegion(0, current)
      commitLoop({ start: 0, end: current, enabled: current >= MIN_LOOP_LENGTH })
      return
    }
    const end = Math.max(current, start + MIN_LOOP_LENGTH)
    paintRegion(start, end)
    commitLoop({ start, end, enabled: true })
  }, [commitLoop, paintRegion])

  const setLoopEnabled = useCallback(
    (enabled) => {
      const { start, end } = loopRef.current
      if (start == null || end == null) return
      commitLoop({ start, end, enabled })
      const ws = waveRef.current
      if (enabled && ws) {
        const t = ws.getCurrentTime()
        if (t < start || t >= end) seek(start)
      }
    },
    [commitLoop, seek],
  )

  const toggleLoop = useCallback(() => {
    setLoopEnabled(!loopRef.current.enabled)
  }, [setLoopEnabled])

  const clearLoop = useCallback(() => {
    if (regionsRef.current) regionsRef.current.clearRegions()
    regionRef.current = null
    commitLoop(emptyLoop())
  }, [commitLoop])

  const setSelectionMode = useCallback((enabled) => setSelectMode(enabled), [])

  const setClickHandler = useCallback((handler) => {
    clickHandlerRef.current = handler
  }, [])

  // Keep the seek/selection interaction mode in sync with the toggle.
  useEffect(() => {
    const ws = waveRef.current
    const regions = regionsRef.current
    if (!ws || !regions) return
    ws.setOptions({ dragToSeek: !selectMode })
    dragSelectionOffRef.current?.()
    dragSelectionOffRef.current = null
    if (selectMode) {
      dragSelectionOffRef.current = regions.enableDragSelection({ color: LOOP_COLOR })
    }
  }, [selectMode, ready])

  useEffect(() => {
    return () => {
      dragSelectionOffRef.current?.()
      dragSelectionOffRef.current = null
    }
  }, [])

  return {
    ready,
    loadState,
    loadPercent,
    loadMessage,
    playing,
    duration,
    currentTime,
    speed,
    zoomIndex,
    pxPerSec,
    loop,
    selectMode,
    load,
    cancelLoad,
    togglePlay,
    seek,
    skip,
    restart,
    setSpeed,
    zoomIn,
    zoomOut,
    resetZoom,
    setPointA,
    setPointB,
    setLoopEnabled,
    toggleLoop,
    clearLoop,
    setSelectionMode,
    setClickHandler,
  }
}
