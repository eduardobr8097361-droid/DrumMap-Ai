import { useRef, useState } from 'react'
import { CrosshairIcon, GaugeIcon, SparkIcon, UploadIcon } from './Icons.jsx'

const highlights = [
  {
    icon: CrosshairIcon,
    title: 'Loop A-B cirúrgico',
    text: 'Marque o compasso difícil e repita sem soltar a baqueta.',
  },
  {
    icon: GaugeIcon,
    title: 'Metade do tempo, mesmo tom',
    text: '0.5x a 1.5x com preservação de pitch para destrinchar a levada.',
  },
  {
    icon: SparkIcon,
    title: 'BPM lido na hora',
    text: 'Análise de onsets no próprio navegador, sem upload para servidor.',
  },
]

export default function UploadPanel({ onFile, loading, error, onDismissError }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  const pick = () => inputRef.current?.click()

  const handleDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer?.files?.[0]
    if (file) onFile(file)
  }

  return (
    <section className="rise-in space-y-4">
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={[
          'panel relative overflow-hidden px-5 py-10 text-center transition-colors sm:px-10 sm:py-14',
          dragging ? 'border-vu-500/60' : '',
        ].join(' ')}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(420px_180px_at_50%_0%,rgba(255,178,36,0.16),transparent_70%)]"
        />
        <div className="relative mx-auto max-w-2xl">
          <div className="mx-auto mb-6 grid h-20 w-20 place-items-center rounded-2xl border border-white/10 bg-studio-800/80 shadow-[0_20px_50px_-25px_rgba(255,178,36,0.7)]">
            <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
              <ellipse cx="32" cy="24" rx="18" ry="7" fill="none" stroke="#ffb224" strokeWidth="2.4" />
              <path d="M14 24v16c0 3.9 8.1 7 18 7s18-3.1 18-7V24" fill="none" stroke="#ffb224" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M14 32c0 3.9 8.1 7 18 7s18-3.1 18-7" fill="none" stroke="rgba(255,178,36,0.45)" strokeWidth="1.6" />
              <path d="M26 44 22 58M38 44l4 14" stroke="#ffd98c" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </div>

          <p className="panel-label mb-3">Sessão local · sem upload</p>
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-mist-100 sm:text-[2.6rem]">
            Solte a faixa. Mapeie o groove.
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-mist-400 sm:text-base">
            Carregue um MP3 ou WAV para ver a forma de onda, isolar um trecho em loop, diminuir a velocidade
            sem mudar o tom e descobrir o BPM aproximado da música.
          </p>

          <div
            className={[
              'mx-auto mt-8 flex max-w-xl flex-col items-center gap-3 rounded-xl border border-dashed px-5 py-6 transition-colors',
              dragging ? 'border-vu-500/80 bg-vu-500/8' : 'border-white/15 bg-white/[0.015]',
            ].join(' ')}
          >
            <button
              type="button"
              onClick={pick}
              disabled={loading}
              className="btn btn-accent px-5 py-2.5 text-sm"
            >
              {loading ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#1a1206]/30 border-t-[#1a1206]" />
                  Lendo arquivo…
                </>
              ) : (
                <>
                  <UploadIcon className="h-4 w-4" />
                  Escolher arquivo
                </>
              )}
            </button>
            <p className="text-xs text-mist-400">
              ou arraste e solte aqui · <span className="font-mono text-mist-300">MP3</span> /{' '}
              <span className="font-mono text-mist-300">WAV</span> · até 150 MB
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mx-auto mt-5 flex max-w-xl items-start gap-3 rounded-xl border border-alert-500/35 bg-alert-500/10 px-4 py-3 text-left"
            >
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-alert-500/20 font-mono text-[0.7rem] font-bold text-alert-500">
                !
              </span>
              <p className="flex-1 text-sm text-[#ffd2cb]">{error}</p>
              <button
                type="button"
                onClick={onDismissError}
                className="text-xs font-medium text-[#ffd2cb]/70 underline-offset-2 hover:underline"
              >
                fechar
              </button>
            </div>
          )}

          <p className="mt-6 font-mono text-[0.65rem] uppercase tracking-[0.18em] text-mist-400/80">
            Nada é enviado · tudo processado no seu dispositivo
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".mp3,.wav,.wave,audio/mpeg,audio/wav,audio/x-wav"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) onFile(file)
            event.target.value = ''
          }}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {highlights.map(({ icon: Icon, title, text }) => (
          <div key={title} className="panel px-4 py-4">
            <Icon className="h-5 w-5 text-vu-500" />
            <h2 className="mt-3 font-display text-sm font-semibold text-mist-100">{title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-mist-400">{text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
