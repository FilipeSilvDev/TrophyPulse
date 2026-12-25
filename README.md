# TrophyPulse

<p align="center">
  <img src="src/renderer/src/img/logo/trophypulse-horizontal-light.svg" alt="TrophyPulse Logo" width="320" />
</p>

**Notificações de conquistas da Steam no estilo PlayStation 5**, com rastreamento 100% local, sem necessidade de Steam Web API Key, suporte nativo a overlay transparente e integração com **Discord Webhook**.

---

## ✨ Funcionalidades

- **Zero API Key:** lê diretamente os arquivos locais da Steam (`appcache/stats/UserGameStats_*.bin` e `UserGameStatsSchema_*.bin`) em tempo real usando `chokidar`. Funciona inclusive com perfil privado.
- **Estilo PlayStation 5:** cards translúcidos com `backdrop-filter: blur`, ícone real da conquista (com fallback automático), medalhas por raridade (**Bronze**, **Prata**, **Ouro**, **Rara** e **Platina**) e sons personalizados (`.m4a`).
- **Classificação automática por raridade:** consulta o endpoint público `GetGlobalAchievementPercentagesForApp` da Valve para definir o tier de cada conquista.
- **Overlay transparente e click-through:** janela em tela cheia invisível que não bloqueia cliques nem atrapalha o jogo.
- **Página de Conquistas:** explore todo o histórico salvo no SQLite com busca por texto e filtros combinados por **jogo** (com progresso `desbloqueadas/total`), **status** (Todas, Desbloqueadas ou Bloqueadas) e **raridade** (Bronze, Prata, Ouro, Rara e Platina).
- **Integração com Discord Webhook:** envie automaticamente suas conquistas para um canal do Discord com:
  - **Card estilo PS5 em anexo:** imagem PNG gerada em memória (fiel ao overlay), sem dependências extras nem hospedagem externa.
  - **Embed rico e dinâmico:** cor lateral por raridade, percentual global, descrição e horário do desbloqueio.
  - **Filtros de envio:** ative/desative sem apagar a URL, defina a raridade mínima e escolha se deseja notificar **Platina (100%)**.
  - **Identidade padronizada & Privacidade:** envio com nome e avatar do TrophyPulse, botão **Testar Webhook** e URL mascarada por padrão.
- **Histórico & Prevenção de duplicidade:** tudo é salvo localmente no **SQLite** (`better-sqlite3`), garantindo que conquistas antigas nunca disparem notificações repetidas.
- **System Tray:** fechar a janela minimiza o TrophyPulse para a bandeja do sistema, mantendo o rastreamento ativo em segundo plano.
- **Configurações persistentes:** controle de volume, ativação de áudio, duração das notificações e preferências do Discord salvos no banco local.

---

## 🚀 Como Usar (Linux)

1. Baixe o arquivo `TrophyPulse_V1.2.0.AppImage` na aba [Releases](https://github.com/TrophyPulseApp/TrophyPulse/releases).
2. Dê permissão de execução ao arquivo:
   ```bash
   chmod +x TrophyPulse_V1.2.0.AppImage
   ```
3. Execute o AppImage com dois cliques ou pelo terminal:
   ```bash
   ./TrophyPulse_V1.2.0.AppImage
   ```

> **Nota sobre Wayland:** em compositors Wayland (GNOME, KDE, Hyprland, iNiR Shell), janelas comuns não podem se posicionar livremente no topo. O AppImage do TrophyPulse já inclui um wrapper automático (`build/afterPack.js`) que inicia o app via **XWayland** (`--ozone-platform=x11`) para garantir transparência, posicionamento correto e *click-through*.

---

## 🛠️ Tecnologias

- **Core:** Electron + TypeScript + Node.js
- **Frontend:** React + Vite (`electron-vite`) + Framer Motion + Lucide Icons
- **Banco de Dados:** SQLite (`better-sqlite3`)
- **Monitoramento:** `chokidar` + parser binário VDF / Stats da Steam
- **Integrações:** Steam public rarity endpoint + Discord Webhook (`multipart/form-data` com captura de card via `BrowserWindow` oculta)
- **Empacotamento:** `electron-builder` (AppImage)

---

## 🗺️ Roadmap

- [x] **v1.0.0:** Detecção local sem API Key, overlay estilo PS5, áudio, SQLite, HomePage, Configurações, System Tray e build Linux (AppImage).
- [x] **v1.1.0:** Página de **Conquistas** com busca e filtros combinados por jogo, status e raridade.
- [x] **v1.2.0:** Integração com **Discord Webhook** com embed dinâmico e card estilo PS5 em anexo.
- [ ] **Próximos passos:** Notification Studio (edição visual de posição/tamanho/temas em tempo real), suporte a build Windows (`.exe` / NSIS), Bot oficial do Discord (menções automáticas, ranks e cargos) e sincronização opcional em nuvem via `SteamID64`.

---

## 📄 Licença

Este projeto é distribuído sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.