import { useCallback, useEffect, useRef, useState } from 'react'
import { detectBpm, MAX_BPM, MIN_BPM } from '../lib/bpm.js'
import { RefreshIcon, SparkIcon } from './Icons.jsx'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

function confidenceTone(value) {
  if (value >= 70) return { label: 'Alta', color: 'bg-signal-500', text: 'text-signal-500' }
  if (value >= 45) return { label: 'Média', color: 'bg-vu-500', text: 'text-vu-300' }
  return { label: 'Baixa', color: 'bg-alert-500', text: 'text-alert-500' }
}

export default function BpmCard({ track, onBpmChange }) {
  const [status, setStatus] = useState('idle')
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState(null)
  const [bpm, setBpm] = useState(null)
  const [error, setError] = useState(null)
  const [manual, setManual] = useState(false)
  const runIdRef = useRef(0)
  const onBpmChangeRef = useRef(onBpmChange)
  onBpmChangeRef.current = onBpmChange

  const analyze = useCallback(async () => {
    if (!track?.buffer) return
    const runId = runIdRef.current + 1
    runIdRef.current = runId
    setStatus('analyzing')
    setProgress(0.05)
    setError(null)
    setManual(false)
    try {
      const analysis = await detectBpm(track.buffer, (value) => {
        if (runIdRef.current === runId) setProgress(value)
      })
      if (runIdRef.current !== runId) return
      setResult(analysis)
      setBpm(analysis.bpm)
      setStatus('done')
    } catch (err) {
      if (runIdRef.current !== runId) return
      setError(err?.message || 'A análise falhou.')
      setStatus('error')
    }
  }, [track?.buffer])

  useEffect(() => {
    setResult(null)
    setBpm(null)
    setError(null)
    setStatus('idle')
    if (track?.buffer) analyze()
  }, [track?.key, track?.buffer, analyze])

  useEffect(() => {
    onBpmChangeRef.current?.(bpm)
  }, [bpm])

  const adjust = (factor) => {
    setBpm((previous) => {
      if (!previous) return previous
      return clamp(Math.round(previous * factor), MIN_BPM, MAX_BPM)
    })
    setManual(true)
  }

  const tone = result ? confidenceTone(result.confidence) : null
  const analyzing = status === 'analyzing'

  return (
    <section className="panel flex h-full flex-col gap-4 p-4 sm:p-5">
      <header className="flex items-center justify-between gap-2">
        <span className="panel-label">Tempo detectado</span>
        <span className="chip">
          <SparkIcon className="h-3 w-3 text-vu-500" />
          Web Audio
        </span>
      </header>

      <div className="flex items-center gap-4">
        <div className="relative grid h-[104px] w-[104px] shrink-0 place-items-center">
          <span className="absolute inset-0 rounded-full border border-vu-500/20" aria-hidden="true" />
          {bpm && (
            <span
              className="bpm-pulse absolute inset-0 rounded-full border-2 border-vu-500/50"
              style={{ '--pulse-duration': `${(60 / bpm).toFixed(3)}s` }}
              aria-hidden="true"
            />
          )}
          <span
            className="absolute inset-2 rounded-full bg-[radial-gradient(circle,rgba(255,178,36,0.18),transparent_72%)]"
            aria-hidden="true"
          />
          <div className="relative text-center">
            <div className="font-mono text-[2rem] font-bold leading-none tabular-nums text-vu-300">
              {bpm ?? '––'}
            </div>
            <div className="mt-1 font-mono text-[0.55rem] tracking-[0.22em] text-mist-400">BPM</div>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          {analyzing && (
            <>
              <p className="text-sm font-medium text-mist-100">Lendo a pulsação…</p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-vu-600 to-vu-400 transition-[width] duration-300"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              <p className="font-mono text-[0.66rem] text-mist-400">
                {Math.round(progress * 100)}% · decodificando e calculando onsets
              </p>
            </>
          )}

          {status === 'done' && result && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-mist-100">
                  Confiança {tone.label.toLowerCase()}
                </span>
                <span className={`font-mono text-xs ${tone.text}`}>{result.confidence}%</span>
              </div>
              <div className="flex gap-1" aria-hidden="true">
                {Array.from({ length: 12 }).map((_, index) => {
                  const filled = index < Math.round((result.confidence / 100) * 12)
                  return (
                    <span
                      key={index}
                      className={`h-2 flex-1 rounded-sm ${filled ? tone.color : 'bg-white/8'}`}
                    />
                  )
                })}
              </div>
              <p className="font-mono text-[0.66rem] leading-relaxed text-mist-400">
                {result.analyzedSeconds}s analisados
                {manual && <span className="text-vu-300"> · ajustado manualmente</span>}
              </p>
            </>
          )}

          {status === 'error' && (
            <>
              <p className="text-sm font-medium text-alert-500">Não foi possível medir o BPM</p>
              <p className="text-[0.72rem] leading-relaxed text-mist-400">{error}</p>
            </>
          )}

          {status === 'idle' && <p className="text-sm text-mist-400">Aguardando uma faixa.</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => adjust(0.5)}
          disabled={!bpm}
          className="btn flex-1 px-2 py-1.5 font-mono text-[0.72rem]"
          title="Metade do tempo (dobra o tempo por batida)"
        >
          ÷2
        </button>
        <button
          type="button"
          onClick={() => adjust(2)}
          disabled={!bpm}
          className="btn flex-1 px-2 py-1.5 font-mono text-[0.72rem]"
          title="Dobro do tempo"
        >
          ×2
        </button>
        <button
          type="button"
          onClick={analyze}
          disabled={analyzing || !track?.buffer}
          className="btn flex-[1.6] justify-center px-2 py-1.5 text-[0.72rem]"
        >
          <RefreshIcon className={`h-3.5 w-3.5 ${analyzing ? 'animate-spin' : ''}`} />
          {analyzing ? 'Analisando' : 'Recalcular'}
        </button>
      </div>

      <p className="mt-auto text-[0.66rem] leading-relaxed text-mist-400/90">
        Estimativa aproximada por análise de onsets no navegador. Confirme a contagem 1-2-3-4 tocando
        junto.
      </p>
    </section>
  )
}
