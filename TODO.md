

# DrumMap AI — TODO (Fase 3)

## 7. Análise musical via Gemini

- [x] Aba modal de Configurações acessível no cabeçalho, com campos para Google Gemini API key e Replicate API token, visibilidade controlada e persistência exclusiva no `localStorage` do navegador.
- [x] Botão "Gerar mapa com IA" que envia o áudio carregado diretamente do frontend ao endpoint `gemini-2.5-flash`, usando prompt especializado em bateria e saída JSON estruturada.
- [x] JSON solicitado com gênero musical, BPM, fórmula de compasso e lista cronológica de blocos com início/fim em segundos, seção, dinâmica, intensidade 0–10 e tags de arranjo.
- [x] Validação e normalização local do retorno, preenchendo os blocos editáveis da Fase 2 e atualizando o BPM exibido.
- [x] Limite de segurança de 14 MB para áudio inline no Gemini, com mensagem clara para arquivos maiores.

## 8. Isolamento opcional da bateria via Replicate

- [x] Botão "Isolar bateria" usando a API HTTP do Replicate e o modelo `cjwbw/demucs`.
- [x] Polling de previsões `starting`/`processing` até `succeeded`, extração do stem `drums` e carregamento no wavesurfer.
- [x] Quando os stems auxiliares estão disponíveis, mixagem local de `vocals + bass + other` para o modo "Sem bateria" / play-along; modos "Faixa original", "Sem bateria" e "Só bateria".
- [x] Limite explícito de 256 KB para data URL no Replicate em hospedagem puramente estática, com indicação de que arquivos maiores exigem proxy/backend.
- [x] Testado com Playwright usando endpoints simulados: configurações, persistência, JSON Gemini, três blocos preenchidos, isolamento, troca de fonte e console limpo.

## 9. PWA e preparação para Android

- [x] `vite-plugin-pwa` configurado com `registerType: 'autoUpdate'`, manifest instalável, nome curto, descrição, cores, modo standalone, orientação portrait-primary e ícones PNG 192x192/512x512.
- [x] Service Worker gerado em produção com precache do shell/interface e fallback de navegação offline; arquivos de áudio locais continuam fora do cache.
- [x] Mapas editados persistidos por faixa no `localStorage`, restaurados ao reabrir a mesma faixa e disponíveis offline junto com os dados locais do navegador.
- [x] Ergonomia Android ajustada com `touch-action`, alvos de toque maiores, pointer capture para mover/redimensionar blocos e scroll horizontal controlado na onda/mapa.
- [x] Metadados mobile/PWA adicionados ao HTML e build validado com manifest, ícones e `dist/sw.js`.
