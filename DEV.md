# Guia de Desenvolvimento — TrophyPulse

Bem-vindo ao guia de contribuição do **TrophyPulse**! Este documento explica a arquitetura, como rodar o projeto localmente e como gerar builds para distribuição.

---

## 📋 Pré-requisitos

- **Node.js** 18+ (recomendado 20+)
- **npm**
- **Linux** (recomendado para testes de `activeGame.ts` via `/proc` e empacotamento AppImage)
  - Em distribuições Arch/CachyOS, pode ser necessário o `fuse2` para executar AppImages (`sudo pacman -S fuse2`).

---

## 🔧 Instalação e Execução

1. Clone o repositório:
   ```bash
   git clone https://github.com/FilipeSilvDev/TrophyPulse.git
   cd TrophyPulse
   ```

2. Instale as dependências:
   ```bash
   npm install
   ```

3. Rode em modo de desenvolvimento:
   ```bash
   npm run dev
   ```
   *(No Linux sob Wayland, se o overlay abrir centralizado como janela comum, rode com `ELECTRON_OZONE_PLATFORM_HINT=x11 npm run dev` ou `--ozone-platform=x11`.)*

---

## 🏗️ Arquitetura e Estrutura de Pastas

```text
trophypulse/
├── build/
│   └── afterPack.js         # Wrapper automático para flags X11/sandbox no AppImage Linux
├── src/
│   ├── main/                # Processo Principal (Node.js / Electron)
│   │   ├── index.ts         # Ciclo de vida, tray, IPC handlers, janela principal
│   │   ├── database/        # SQLite (better-sqlite3), gamesRepo, achievementsRepo
│   │   ├── steam/           # steamFinder, statsReader (appcache/stats), rarityClient
│   │   ├── tracker/         # activeGame (/proc), achievementWatcher (chokidar), notificationQueue
│   │   └── overlay/         # overlayWindow (janela transparente fullscreen click-through)
│   ├── preload/
│   │   └── index.ts         # Ponte segura (contextBridge) expondo window.trophypulse
│   ├── shared/
│   │   └── ipc.ts           # Tipos TypeScript compartilhados entre Main, Preload e Renderer
│   └── renderer/            # Interface React + Vite
│       ├── index.html       # CSP configurada para permitir ícones da CDN da Steam
│       └── src/
│           ├── App.tsx      # Roteamento (#/overlay vs Dashboard/Sidebar)
│           ├── pages/       # HomePage, SettingsPage
│           ├── components/  # PS5TrophyToast
│           ├── img/         # Logos, medalhas/troféus PNG e GIF de Platina
│           ├── audio/       # Sons PS5 (.m4a)
│           └── assets/      # base.css e main.css (transparência global para o overlay)
└── package.json
```

---

## 🔑 Pontos Técnicos Importantes

### 1. Rastreamento 100% Local (Sem API Key)
- **`src/main/steam/statsReader.ts`**: faz o parse binário de `UserGameStatsSchema_<AppID>.bin` (nomes, descrições e hashes de ícones) e `UserGameStats_<SteamID3>_<AppID>.bin` (bits de desbloqueio).
- **`src/main/tracker/activeGame.ts`**: no Linux, lê `/proc/<pid>/environ` procurando `SteamAppId=<id>`.
- **`src/main/steam/rarityClient.ts`**: consulta o endpoint público `GetGlobalAchievementPercentagesForApp/v2/` (sem necessidade de chave).

### 2. Janela de Overlay (`#/overlay`)
- Em `src/renderer/src/App.tsx`, a verificação de hash deve aceitar tanto `#/overlay` quanto `#overlay` e retornar **`<OverlayView />` antecipadamente**, antes de renderizar a sidebar ou qualquer página principal.
- Em `src/renderer/src/assets/base.css`, `html, body, #root` precisam permanecer com `background: transparent;`.

### 3. Content-Security-Policy (CSP)
Para carregar os ícones reais das conquistas no Electron, o `src/renderer/index.html` deve manter na diretiva `img-src`:

```text
https://cdn.cloudflare.steamstatic.com https://steamcdn-a.akamaihd.net
```

### 4. Autoplay de Áudio
Como a janela do overlay usa `focusable: false`, o `src/main/index.ts` deve definir antes do `app.whenReady()`:

```ts
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
```

---

## 📦 Build e Empacotamento

### Linux (AppImage)
```bash
npm run build:linux
```
O arquivo final será gerado em `_release/TrophyPulse_V<versao>.AppImage`. O script `build/afterPack.js` envolve automaticamente o binário com:
- `ELECTRON_OZONE_PLATFORM_HINT=x11`
- `--ozone-platform=x11 --no-sandbox --disable-gpu-sandbox`

### Windows (Futuro)
Como `better-sqlite3` é um módulo nativo em C++, o build para Windows deve ser feito em uma máquina Windows (ou via GitHub Actions):
```bash
npm install
npx @electron/rebuild -f -w better-sqlite3
npm run build
npx electron-builder --win
```

---

## 🤝 Como Contribuir

1. Faça um **Fork** do repositório.
2. Crie uma branch para sua feature ou correção:
   ```bash
   git checkout -b feat/minha-melhoria
   ```
3. Faça seus commits seguindo mensagens claras (ex.: `feat:`, `fix:`, `docs:`).
4. Abra um **Pull Request** descrevendo o que foi alterado e como testar.