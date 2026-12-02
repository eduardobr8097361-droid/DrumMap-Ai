# DrumMap AI

Estúdio de estudo para bateristas: carregue um MP3/WAV, veja a forma de onda, isole um trecho em loop
A-B, reduza a velocidade sem mudar o tom, descubra o BPM aproximado e monte um mapa musical da música em
blocos (seção, dinâmica 0–10 e tags de arranjo) para exportar em PDF. O player e o BPM funcionam no
navegador; as análises Gemini/Replicate só enviam o áudio quando o usuário inicia explicitamente a ação.

## Stack

- React 19 + Vite 7 + Tailwind CSS 4
- wavesurfer.js 7 (forma de onda, regiões A-B, timeline)
- Web Audio API para a análise de BPM (envelope de onsets + autocorrelação + correção de oitava)
- jsPDF 4 para exportar o mapa musical em PDF A4 (carregado sob demanda)
- Google Gemini 2.5 Flash para análise musical multimodal e JSON estruturado
- Replicate Demucs para separação opcional de bateria no frontend
- `vite-plugin-pwa` para instalação no Android e uso offline do shell/mapas salvos

## Desenvolvimento

```bash
pnpm install
pnpm dev      # http://localhost:3000
pnpm build    # gera dist/
pnpm preview  # serve o build
```

## Deploy no GitHub Pages

O workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builda e publica o app a
cada push na `main`. No repositório do GitHub, em **Settings → Pages**, escolha **Source: GitHub
Actions**.

O `vite.config.js` lê a base path da variável `VITE_BASE`. O workflow a calcula automaticamente a
partir do nome do repositório:

- repositório de projeto (`usuario/drummap-ai`) → `VITE_BASE=/drummap-ai/`
- repositório de usuário (`usuario.github.io`) → `VITE_BASE=/`

Para um deploy manual em outro caminho, rode `VITE_BASE=/seu-caminho/ pnpm build`.

## Instalação como PWA e Google Play

O build gera `manifest.webmanifest`, ícones em `dist/icons/` e `dist/sw.js`. O service worker
precacheia a interface; mapas são salvos por faixa no `localStorage` e arquivos de áudio carregados
localmente não entram no cache. Depois de publicar em HTTPS no GitHub Pages, abra o endereço no Chrome
Android e use **Instalar app** ou **Adicionar à tela inicial**.

Para gerar o pacote Android, abra [PWABuilder](https://www.pwabuilder.com/), informe a URL pública do
GitHub Pages e corrija qualquer aviso de manifest/HTTPS. Em seguida escolha **Android** e **Trusted Web
Activity**, gere o projeto/pacote e baixe o `.aab`. Na Google Play Console, crie o aplicativo, preencha
nome, descrição, classificação, política de privacidade, ícone e screenshots, configure a assinatura e
envie o `.aab` em uma faixa de teste antes da publicação. A Play Console exige uma conta de desenvolvedor
Google e pode solicitar requisitos adicionais de identidade, conteúdo e segurança.

## Mapa musical

Abaixo da onda, a grade de blocos acompanha a reprodução (bloco atual destacado) e o zoom. Cada bloco
guarda seção, dinâmica da bateria, intensidade de 0 a 10 e tags de arranjo. Crie blocos clicando/arrastando
na onda em **Adicionar na onda** (ou na própria grade), arraste para mover, puxe as bordas para
redimensionar e clique para editar no painel do bloco. O botão **Exportar PDF** gera um A4 claro com
visão geral colorida, legenda e tabela por bloco, pronto para imprimir ou ler no tablet.

## Automação com IA

Abra **Configurações** no cabeçalho e informe suas chaves. Elas ficam somente no `localStorage` deste
navegador e só são enviadas quando você clica em uma ação de IA. **Gerar mapa com IA** envia a faixa
para o Gemini 2.5 Flash, que retorna gênero, BPM, compasso e blocos cronológicos para revisão. O modo
inline do Gemini aceita faixas de até 14 MB nesta implementação estática.

**Isolar bateria** usa o Replicate com Demucs. Depois do processamento, o player oferece a faixa
original, **Sem bateria** (mix local dos stems auxiliares quando disponíveis) e **Só bateria**. Como o
GitHub Pages não possui um servidor para hospedar o arquivo durante a chamada, o caminho direto por
data URL aceita arquivos de até 256 KB; faixas maiores exigem um proxy/backend próprio.

## Atalhos do player

| Tecla | Ação |
| --- | --- |
| `Espaço` | Play / pause |
| `←` / `→` | Voltar / avançar 5 s |
| `A` / `B` | Marcar início / fim do loop na posição atual |
| `L` | Ligar / desligar o loop A-B |
| `M` | Alternar o modo "criar bloco na onda" |
| `Esc` | Sair do modo de criação e fechar o editor de bloco |

## Testes do detector de BPM

```bash
node scripts/test-bpm.mjs
```

O script sintetiza levadas de bateria em tempos conhecidos (90, 120, 128, 174 BPM, ruído) e imprime a
estimativa de BPM e a confiança de cada uma.
