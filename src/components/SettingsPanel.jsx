import { useState } from 'react'
import { CloseIcon, EyeIcon, EyeOffIcon, KeyIcon } from './Icons.jsx'

function SecretField({ label, value, onChange, placeholder, help }) {
  const [visible, setVisible] = useState(false)
  return (
    <label className="block">
      <span className="panel-label">{label}</span>
      <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-2.5 focus-within:border-vu-500/50">
        <KeyIcon className="h-3.5 w-3.5 shrink-0 text-mist-400" />
        <input
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent py-2 text-xs text-mist-100 outline-none placeholder:text-mist-500"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          className="rounded p-1 text-mist-400 hover:bg-white/10 hover:text-mist-100"
          aria-label={visible ? `Ocultar ${label}` : `Mostrar ${label}`}
        >
          {visible ? <EyeOffIcon className="h-3.5 w-3.5" /> : <EyeIcon className="h-3.5 w-3.5" />}
        </button>
      </div>
      <span className="mt-1 block text-[0.65rem] leading-relaxed text-mist-400">{help}</span>
    </label>
  )
}

export default function SettingsPanel({ settings, onUpdate, onClear, onClose }) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-studio-950/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <section className="panel w-full max-w-xl p-4 shadow-[0_30px_100px_-35px_rgba(0,0,0,0.9)] sm:p-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="panel-label">DrumMap AI</p>
            <h2 id="settings-title" className="mt-1 font-display text-xl font-semibold text-mist-100">Configurações</h2>
            <p className="mt-1 text-xs leading-relaxed text-mist-400">As chaves ficam somente neste navegador, no localStorage. Elas são enviadas diretamente aos provedores quando você inicia uma análise.</p>
          </div>
          <button type="button" onClick={onClose} className="btn h-8 w-8 p-0" aria-label="Fechar configurações"><CloseIcon /></button>
        </header>

        <div className="mt-5 space-y-4">
          <SecretField
            label="Google Gemini API key"
            value={settings.geminiKey}
            onChange={(value) => onUpdate({ geminiKey: value })}
            placeholder="AIza…"
            help="Usada pelo Gemini 2.5 Flash para ouvir a faixa e gerar o JSON do mapa."
          />
          <SecretField
            label="Replicate API token (opcional)"
            value={settings.replicateToken}
            onChange={(value) => onUpdate({ replicateToken: value })}
            placeholder="r8_…"
            help="Usado pelo Demucs para separar a bateria. O modo estático aceita data URLs pequenas; para faixas grandes será necessário um proxy/backend."
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-4">
          <button type="button" onClick={onClear} className="btn px-3 py-1.5 text-[0.7rem]">Apagar chaves locais</button>
          <button type="button" onClick={onClose} className="btn btn-accent px-4 py-1.5 text-[0.7rem]">Concluído</button>
        </div>
      </section>
    </div>
  )
}
