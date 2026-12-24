# TrophyPulse

<p align="center">
  <img src="src/renderer/src/img/logo/trophypulse-horizontal-light.svg" alt="TrophyPulse Logo" width="320" />
</p>

**Notificações de conquistas da Steam no estilo PlayStation 5**, com rastreamento 100% local, sem necessidade de Steam Web API Key e suporte nativo a overlay transparente.

---

## ✨ Funcionalidades

- **Zero API Key:** lê diretamente os arquivos locais da Steam (`appcache/stats/UserGameStats_*.bin` e `UserGameStatsSchema_*.bin`) em tempo real usando `chokidar`. Funciona inclusive com perfil privado.
- **Estilo PlayStation 5:** cards translúcidos com `backdrop-filter: blur`, ícone real da conquista (com fallback automático), medalhas por raridade (**Bronze**, **Prata**, **Ouro**, **Rara** e **Platina**) e sons personalizados (`.m4a`).
- **Classificação automática por raridade:** consulta o endpoint público `GetGlobalAchievementPercentagesForApp` da Valve para definir o tier de cada conquista.
- **Overlay transparente e click-through:** janela em tela cheia invisível que não bloqueia cliques nem atrapalha o jogo.
- **Histórico & Prevenção de duplicidade:** tudo é salvo localmente no **SQLite** (`better-sqlite3`), garantindo que conquistas antigas nunca disparem notificações repetidas.
- **System Tray:** fechar a janela minimiza o TrophyPulse para a bandeja do sistema, mantendo o rastreamento ativo em segundo plano.
- **Configurações persistentes:** controle de volume, ativação de áudio e duração das notificações salvos no banco local.

---

## 🚀 Como Usar (Linux)

1. Baixe o arquivo `TrophyPulse_V1.0.0.AppImage` na aba [Releases](https://github.com/FilipeSilvDev/TrophyPulse/releases).
2. Dê permissão de execução ao arquivo:
   ```bash
   chmod +x TrophyPulse_V1.0.0.AppImage
   ```
3. Execute o AppImage com dois cliques ou pelo terminal:
   ```bash
   ./TrophyPulse_V1.0.0.AppImage
   ```

> **Nota sobre Wayland:** em compositors Wayland (GNOME, KDE, Hyprland, iNiR Shell), janelas comuns não podem se posicionar livremente no topo. O AppImage do TrophyPulse já inclui um wrapper automático (`build/afterPack.js`) que inicia o app via **XWayland** (`--ozone-platform=x11`) para garantir transparência, posicionamento correto e *click-through*.

---

## 🛠️ Tecnologias

- **Core:** Electron + TypeScript + Node.js
- **Frontend:** React + Vite (`electron-vite`) + Framer Motion + Lucide Icons
- **Banco de Dados:** SQLite (`better-sqlite3`)
- **Monitoramento:** `chokidar` + parser binário VDF / Stats da Steam
- **Empacotamento:** `electron-builder` (AppImage)

---

## 🗺️ Roadmap

- [x] **v1.0.0:** Detecção local sem API Key, overlay estilo PS5, áudio, SQLite, HomePage, Configurações, System Tray e build Linux (AppImage).
- [ ] **Próximos passos:** Notification Studio (edição visual de posição/tamanho/temas em tempo real), página de Conquistas com filtros por raridade e suporte a build Windows (`.exe` / NSIS).

---

## 📄 Licença

Este projeto é distribuído sob a licença MIT.
