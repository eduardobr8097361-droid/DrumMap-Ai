import { SparkIcon } from './Icons.jsx'

export default function AiToolsPanel({
  analysis,
  analysisState,
  analysisMessage,
  analysisProgress,
  isolationState,
  sourceMode,
  hasGeminiKey,
  hasReplicateToken,
  onAnalyze,
  onCancelAnalyze,
  onIsolate,
  onCancelIsolate,
  onSourceMode,
  isolationMessage,
  canProcess,
}) {
  const analyzing = analysisState === 'busy'
  const isolating = isolationState === 'busy'
  return (
    <section className="panel p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="panel-label">Assistente de arranjo</span>
            <span className="chip border-signal-500/25 bg-signal-500/8 text-signal-400">Gemini + Demucs</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-semibold text-mist-100">Automatize o primeiro rascunho do mapa</h2>
          <p className="mt-1 max-w-2xl text-[0.72rem] leading-relaxed text-mist-400">
            O Gemini escuta a faixa e cria seções, dinâmicas e arranjos editáveis. Áudios longos são reduzidos para mono antes do envio para evitar cópias Base64 gigantes.
          </p>
        </div>
        {analyzing ? (
          <button type="button" onClick={onCancelAnalyze} className="btn border-alert-500/35 px-3 py-2 text-[0.72rem] text-alert-300">
            Cancelar análise
          </button>
        ) : (
          <button
            type="button"
            onClick={onAnalyze}
            disabled={!canProcess || !hasGeminiKey}
            className="btn btn-accent px-3 py-2 text-[0.72rem]"
            title={!canProcess ? 'Aguarde a forma de onda terminar de carregar' : !hasGeminiKey ? 'Adicione a chave Gemini em Configurações' : undefined}
          >
            <SparkIcon className="h-3.5 w-3.5" />
            Gerar mapa com IA
          </button>
        )}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto]">
        <div className="rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2.5">
          {analysis ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[0.66rem] text-mist-300">
              <span><b className="text-mist-100">Gênero</b> {analysis.genre}</span>
              <span><b className="text-mist-100">BPM</b> {analysis.bpm ?? '—'}</span>
              <span><b className="text-mist-100">Compasso</b> {analysis.meter}</span>
              <span><b className="text-mist-100">Blocos</b> {analysis.blocks.length}</span>
            </div>
          ) : (
            <p className="text-[0.68rem] text-mist-400">Nenhuma análise IA nesta faixa. A chave é usada somente ao clicar no botão.</p>
          )}
          {analysisState === 'busy' && (
            <div className="mt-2" aria-live="polite">
              <div className="flex items-center justify-between gap-2 font-mono text-[0.66rem] text-vu-300">
                <span className="truncate">{analysisMessage || 'Preparando análise…'}</span>
                <span className="shrink-0 tabular-nums">{Math.round(analysisProgress)}%</span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-vu-500 transition-[width] duration-200" style={{ width: `${Math.max(3, analysisProgress)}%` }} />
              </div>
              <p className="mt-1 font-mono text-[0.58rem] text-mist-400">Etapas: leitura local → decodificação → conversão mono → envio → resposta. Limite: 8 minutos.</p>
            </div>
          )}
          {analysisState === 'error' && <p className="mt-1.5 text-[0.68rem] text-alert-500">{analysisMessage || 'A análise falhou. Confira a chave e tente novamente.'}</p>}
          {analysisState === 'cancelled' && <p className="mt-1.5 text-[0.68rem] text-mist-300">{analysisMessage}</p>}
          {analysisState === 'done' && <p className="mt-1.5 text-[0.68rem] text-signal-400">Mapa gerado. Os blocos continuam totalmente editáveis.</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2.5">
          <span className="panel-label">Fonte</span>
          <button type="button" onClick={() => onSourceMode('original')} aria-pressed={sourceMode === 'original'} className={['btn px-2.5 py-1 text-[0.66rem]', sourceMode === 'original' ? 'btn-on' : ''].join(' ')}>Faixa original</button>
          <button type="button" onClick={() => onSourceMode('accompaniment')} disabled={isolationState !== 'ready'} aria-pressed={sourceMode === 'accompaniment'} className={['btn px-2.5 py-1 text-[0.66rem]', sourceMode === 'accompaniment' ? 'btn-on' : ''].join(' ')}>Sem bateria</button>
          <button type="button" onClick={() => onSourceMode('drums')} disabled={isolationState !== 'ready'} aria-pressed={sourceMode === 'drums'} className={['btn px-2.5 py-1 text-[0.66rem]', sourceMode === 'drums' ? 'btn-on' : ''].join(' ')}>Só bateria</button>
          {isolating ? (
            <button type="button" onClick={onCancelIsolate} className="btn border-alert-500/35 px-2.5 py-1 text-[0.66rem] text-alert-300">Cancelar isolamento</button>
          ) : (
            <button type="button" onClick={onIsolate} disabled={!canProcess || !hasReplicateToken} className="btn px-2.5 py-1 text-[0.66rem]" title={!canProcess ? 'Aguarde a forma de onda terminar de carregar' : !hasReplicateToken ? 'Adicione o token Replicate em Configurações' : undefined}>
              {isolationState === 'ready' ? 'Reprocessar bateria' : 'Isolar bateria'}
            </button>
          )}
        </div>
      </div>
      {isolationState === 'error' && <p className="mt-2 text-[0.68rem] text-alert-500">{isolationMessage || 'Não foi possível isolar a bateria. Confira o token e tente novamente.'}</p>}
      {isolationState === 'cancelled' && <p className="mt-2 text-[0.68rem] text-mist-300">{isolationMessage}</p>}
      {isolationState === 'busy' && isolationMessage && (
        <div className="mt-2" aria-live="polite">
          <p className="text-[0.66rem] text-vu-300">{isolationMessage}</p>
          <p className="mt-1 font-mono text-[0.58rem] text-mist-400">Etapas: leitura → conversão mono → envio → processamento Demucs. Limite: 12 minutos.</p>
        </div>
      )}
      {isolationState === 'ready' && <p className="mt-2 text-[0.66rem] text-mist-400">Stem de bateria pronto. Use “Sem bateria” para play-along, “Só bateria” para estudar a execução ou volte à faixa original.</p>}
    </section>
  )
}
