import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Check,
  Clock,
  Crown,
  Flame,
  Gamepad2,
  Monitor,
  Play,
  Radio,
  RefreshCw,
  Sparkles,
  Trophy,
  Zap
} from 'lucide-react'
import type {
  AchievementWithGame,
  AppStatus,
  RecentAchievement,
  SteamInfo,
  TrophyTier
} from '../../../shared/ipc'

import '../assets/pages.css'

import trophyBronze from '../img/trophy-bronze.png'
import trophySilver from '../img/trophy-silver.png'
import trophyGold from '../img/trophy-gold.png'
import trophyPlatinum from '../img/trophy-platinum.png'
import trophyRare from '../img/trophy-rare.png'

const TIER_ORDER: TrophyTier[] = ['platinum', 'rare', 'gold', 'silver', 'bronze']

const TIER_META: Record<
  TrophyTier,
  { label: string; color: string; icon: string; points: number }
> = {
  bronze: { label: 'Bronze', color: '#cd7f32', icon: trophyBronze, points: 15 },
  silver: { label: 'Prata', color: '#cbd5e1', icon: trophySilver, points: 30 },
  gold: { label: 'Ouro', color: '#facc15', icon: trophyGold, points: 90 },
  rare: { label: 'Rara', color: '#a855f7', icon: trophyRare, points: 120 },
  platinum: { label: 'Platina', color: '#e2e8f0', icon: trophyPlatinum, points: 300 }
}

interface StoredGame {
  appId: number
  name: string
  iconUrl: string | null
  lastPlayed: number | null
  totalAchievements: number
  unlockedAchievements: number
}

function computeLevel(totalPoints: number): {
  level: number
  currentXp: number
  requiredXp: number
  progress: number
  title: string
} {
  let level = 1
  let remaining = Math.max(0, Math.floor(totalPoints))
  let requiredXp = 100

  while (remaining >= requiredXp) {
    remaining -= requiredXp
    level++
    requiredXp = 100 + (level - 1) * 50
  }

  let title = 'Iniciante'
  if (level >= 30) title = 'Lenda da Platina'
  else if (level >= 20) title = 'Mestre dos Troféus'
  else if (level >= 12) title = 'Veterano'
  else if (level >= 6) title = 'Caçador'
  else if (level >= 3) title = 'Explorador'

  return {
    level,
    currentXp: remaining,
    requiredXp,
    progress: requiredXp > 0 ? Math.min(100, (remaining / requiredXp) * 100) : 0,
    title
  }
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat('pt-BR').format(n)
}

function formatRelativeDate(timestamp: number | null): string {
  if (!timestamp) return '—'
  const ms = timestamp > 1e12 ? timestamp : timestamp * 1000
  const diffSec = Math.floor((Date.now() - ms) / 1000)

  if (diffSec < 60) return 'Agora'
  if (diffSec < 3600) return `há ${Math.floor(diffSec / 60)} min`
  if (diffSec < 86400) return `há ${Math.floor(diffSec / 3600)} h`
  if (diffSec < 86400 * 7) return `há ${Math.floor(diffSec / 86400)} d`

  return new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

function GameThumb({
  appId,
  name,
  className = 'tp-game-cover'
}: {
  appId: number
  name: string
  className?: string
}): React.JSX.Element {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div className="tp-game-cover-fallback" aria-label={name}>
        <Gamepad2 size={16} />
      </div>
    )
  }

  return (
    <img
      src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`}
      alt={name}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  )
}

export function HomePage(): React.JSX.Element {
  const [status, setStatus] = useState<AppStatus | null>(null)
  const [steamInfo, setSteamInfo] = useState<SteamInfo | null>(null)
  const [games, setGames] = useState<StoredGame[]>([])
  const [allAchievements, setAllAchievements] = useState<AchievementWithGame[]>([])
  const [recent, setRecent] = useState<RecentAchievement[]>([])
  const [activeAppId, setActiveAppId] = useState<number | null>(null)
  const [scanning, setScanning] = useState(false)
  const [lastScanAt, setLastScanAt] = useState<number | null>(null)
  const [libraryFilter, setLibraryFilter] = useState<'tracked' | 'all'>('tracked')
  const [sentTier, setSentTier] = useState<TrophyTier | null>(null)

  const loadData = useCallback(async () => {
    const [appStatus, storedGames, runningId, recentList, fullList] = await Promise.all([
      window.trophypulse.getAppStatus(),
      window.trophypulse.getGames(),
      window.trophypulse.getActiveAppId(),
      window.trophypulse.getRecentAchievements(7).catch(() => []),
      window.trophypulse.getAllAchievements().catch(() => [])
    ])
    setStatus(appStatus)
    setGames(storedGames)
    setActiveAppId(runningId)
    setRecent(recentList)
    setAllAchievements(fullList)
  }, [])

  const handleScanSteam = useCallback(async () => {
    setScanning(true)
    try {
      const info = await window.trophypulse.scanSteam()
      setSteamInfo(info)
      await loadData()
      setLastScanAt(Date.now())
    } finally {
      setScanning(false)
    }
  }, [loadData])

  useEffect(() => {
    handleScanSteam()
    const timer = setInterval(async () => {
      const runningId = await window.trophypulse.getActiveAppId()
      setActiveAppId(runningId)
    }, 5000)
    return () => clearInterval(timer)
  }, [handleScanSteam])

  const handleTriggerTest = (tier: TrophyTier): void => {
    window.trophypulse.triggerTestNotification(tier)
    setSentTier(tier)
    setTimeout(() => {
      setSentTier((prev) => (prev === tier ? null : prev))
    }, 1400)
  }

  const gameNameMap = useMemo(() => {
    const map = new Map<number, string>()
    for (const g of games) map.set(g.appId, g.name)
    return map
  }, [games])

  const activeGame = useMemo(
    () => games.find((g) => g.appId === activeAppId) ?? null,
    [games, activeAppId]
  )

  const summary = useMemo(() => {
    const counts: Record<TrophyTier, number> = {
      bronze: 0,
      silver: 0,
      gold: 0,
      rare: 0,
      platinum: 0
    }
    let totalPoints = 0
    let rarest: AchievementWithGame | null = null

    for (const ach of allAchievements) {
      if (!ach.unlocked) continue
      counts[ach.tier]++
      totalPoints += TIER_META[ach.tier].points

      if (ach.rarity !== null) {
        if (!rarest || (rarest.rarity ?? 999) > ach.rarity) {
          rarest = ach
        }
      }
    }

    const trackedGames = games.filter((g) => g.totalAchievements > 0)
    const totalUnlocked = games.reduce((sum, g) => sum + g.unlockedAchievements, 0)
    const totalPossible = trackedGames.reduce((sum, g) => sum + g.totalAchievements, 0)
    const completionPct =
      totalPossible > 0 ? Math.round((totalUnlocked / totalPossible) * 100) : 0

    return {
      counts,
      totalPoints,
      totalUnlocked,
      totalPossible,
      completionPct,
      trackedCount: trackedGames.length,
      rarest,
      levelInfo: computeLevel(totalPoints)
    }
  }, [allAchievements, games])

  const displayedGames = useMemo(() => {
    const sorted = [...games].sort((a, b) => {
      const aHas = a.totalAchievements > 0 ? 1 : 0
      const bHas = b.totalAchievements > 0 ? 1 : 0
      if (aHas !== bHas) return bHas - aHas

      const aPct = a.totalAchievements > 0 ? a.unlockedAchievements / a.totalAchievements : -1
      const bPct = b.totalAchievements > 0 ? b.unlockedAchievements / b.totalAchievements : -1
      if (aPct !== bPct) return bPct - aPct

      return a.name.localeCompare(b.name)
    })

    if (libraryFilter === 'tracked') {
      const tracked = sorted.filter((g) => g.totalAchievements > 0)
      return tracked.length > 0 ? tracked : sorted.slice(0, 12)
    }
    return sorted.slice(0, 16)
  }, [games, libraryFilter])

  const activeProgressPct =
    activeGame && activeGame.totalAchievements > 0
      ? Math.round((activeGame.unlockedAchievements / activeGame.totalAchievements) * 100)
      : 0

  return (
    <div className="tp-page">
      {/* Hero Header com Nível & Progresso */}
      <motion.header
        className="tp-hero"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="tp-hero-top">
          <div className="tp-hero-identity">
            <span className="tp-eyebrow">
              <Zap size={12} color="#38bdf8" />
              {steamInfo?.found ? 'Steam Conectada • 100% Local' : 'Rastreamento Local'}
            </span>
            <h1 className="tp-hero-title">
              {steamInfo?.user?.personaName
                ? `Olá, ${steamInfo.user.personaName}`
                : 'Bem-vindo ao TrophyPulse'}
            </h1>
            <p className="tp-hero-subtitle">
              Notificações no estilo PlayStation 5 em tempo real, sem precisar de Steam Web API Key.
              {lastScanAt && (
                <span style={{ marginLeft: 8, opacity: 0.72 }}>
                  • Atualizado {formatRelativeDate(lastScanAt)}
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={handleScanSteam}
            disabled={scanning}
            className="tp-btn tp-btn-accent"
          >
            <RefreshCw size={15} className={scanning ? 'tp-spin' : undefined} />
            {scanning ? 'Escaneando...' : 'Reescanear Steam'}
          </button>
        </div>

        <div className="tp-hero-xp">
          <div className="tp-xp-meta">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="tp-level-badge">
                <Crown size={12} />
                Nível {summary.levelInfo.level}
              </span>
              <span style={{ color: 'rgba(228, 228, 231, 0.78)', fontWeight: 500 }}>
                {summary.levelInfo.title}
              </span>
            </div>
            <span style={{ color: 'rgba(228, 228, 231, 0.56)', fontSize: 12 }}>
              <strong style={{ color: '#fafafa' }}>
                {formatNumber(summary.levelInfo.currentXp)}
              </strong>{' '}
              / {formatNumber(summary.levelInfo.requiredXp)} pts para o Nível{' '}
              {summary.levelInfo.level + 1}
            </span>
          </div>
          <div className="tp-xp-track">
            <div className="tp-xp-fill" style={{ width: `${summary.levelInfo.progress}%` }} />
          </div>
        </div>
      </motion.header>

      {/* Banner de Monitoramento em Tempo Real */}
      <motion.section
        className={`tp-live-banner ${activeAppId ? 'is-active' : ''}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.04 }}
      >
        <div className="tp-live-left">
          <div className="tp-dot-wrap">
            {activeAppId && <span className="tp-dot-ring" />}
            <span className="tp-dot-core" />
          </div>

          {activeGame && (
            <GameThumb appId={activeGame.appId} name={activeGame.name} className="tp-live-cover" />
          )}

          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="tp-live-label">
              {activeAppId ? 'Monitorando agora' : 'Em espera'}
            </div>
            <div className="tp-live-title">
              {activeGame
                ? activeGame.name
                : activeAppId
                  ? `AppID ${activeAppId}`
                  : 'Abra um jogo da Steam para iniciar a detecção automática de troféus'}
            </div>
          </div>
        </div>

        <div className="tp-live-right">
          {activeGame && activeGame.totalAchievements > 0 && (
            <span className="tp-live-pill">
              {activeGame.unlockedAchievements}/{activeGame.totalAchievements} ({activeProgressPct}
              %)
            </span>
          )}
          <Radio size={18} color={activeAppId ? '#38bdf8' : '#71717a'} />
        </div>
      </motion.section>

      {/* KPI Bento Grid */}
      <motion.section
        className="tp-kpi-grid"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.08 }}
      >
        <div className="tp-kpi-card">
          <div className="tp-kpi-top">
            <span className="tp-kpi-label">Jogos Detectados</span>
            <span className="tp-kpi-icon">
              <Gamepad2 size={15} color="#a5b4fc" />
            </span>
          </div>
          <div className="tp-kpi-value">{games.length}</div>
          <div className="tp-kpi-sub">
            {summary.trackedCount > 0
              ? `${summary.trackedCount} com conquistas sincronizadas`
              : 'Nenhum schema carregado ainda'}
          </div>
        </div>

        <div className="tp-kpi-card">
          <div className="tp-kpi-top">
            <span className="tp-kpi-label">Troféus Desbloqueados</span>
            <span className="tp-kpi-icon">
              <Trophy size={15} color="#facc15" />
            </span>
          </div>
          <div className="tp-kpi-value">{formatNumber(summary.totalUnlocked)}</div>
          <div className="tp-kpi-sub">
            {summary.totalPossible > 0
              ? `${summary.completionPct}% de ${formatNumber(summary.totalPossible)} rastreadas`
              : 'Abra um jogo para sincronizar'}
          </div>
        </div>

        <div className="tp-kpi-card">
          <div className="tp-kpi-top">
            <span className="tp-kpi-label">Pontuação Total</span>
            <span className="tp-kpi-icon">
              <Flame size={15} color="#fb923c" />
            </span>
          </div>
          <div className="tp-kpi-value">
            {formatNumber(summary.totalPoints)}
            <span style={{ fontSize: 13, fontWeight: 500, color: 'rgba(228,228,231,0.5)', marginLeft: 5 }}>
              pts
            </span>
          </div>
          <div className="tp-kpi-sub">
            {summary.counts.platinum > 0
              ? `${summary.counts.platinum} Platina(s) conquistada(s)`
              : `${summary.counts.gold + summary.counts.rare} Ouro/Raras`}
          </div>
        </div>

        <div className="tp-kpi-card">
          <div className="tp-kpi-top">
            <span className="tp-kpi-label">Ambiente & Overlay</span>
            <span className="tp-kpi-icon">
              <Monitor size={15} color="#4ade80" />
            </span>
          </div>
          <div className="tp-kpi-value" style={{ fontSize: 19, paddingTop: 4 }}>
            {status ? `${status.platform} • ${status.isWayland ? 'Wayland' : 'X11'}` : '—'}
          </div>
          <div className="tp-kpi-sub">
            {status ? `TrophyPulse v${status.version} • Pronto` : 'Verificando sistema...'}
          </div>
        </div>
      </motion.section>

      {/* Vitrine de Troféus por Raridade */}
      <motion.section
        className="tp-tier-grid"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay: 0.11 }}
      >
        {TIER_ORDER.map((tier) => {
          const meta = TIER_META[tier]
          return (
            <div
              key={tier}
              className="tp-tier-card"
              style={{ '--tp-tier-color': meta.color } as React.CSSProperties}
            >
              <img src={meta.icon} alt={meta.label} className="tp-tier-card-icon" />
              <div style={{ minWidth: 0 }}>
                <div className="tp-tier-card-count">{formatNumber(summary.counts[tier])}</div>
                <div className="tp-tier-card-label">{meta.label}</div>
              </div>
            </div>
          )
        })}
      </motion.section>

      {/* Spotlight: Conquista Mais Rara */}
      {summary.rarest && (
        <motion.section
          className="tp-spotlight"
          style={
            {
              '--tp-tier-color': TIER_META[summary.rarest.tier].color
            } as React.CSSProperties
          }
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.14 }}
        >
          <div className="tp-spotlight-left">
            <img
              src={summary.rarest.iconUrl || TIER_META[summary.rarest.tier].icon}
              alt={summary.rarest.displayName}
              className="tp-spotlight-icon"
              onError={(e) => {
                e.currentTarget.src = TIER_META[summary.rarest!.tier].icon
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div className="tp-spotlight-tag">
                <Sparkles size={11} /> Conquista mais rara desbloqueada
              </div>
              <div className="tp-spotlight-title">{summary.rarest.displayName}</div>
              <div className="tp-spotlight-meta">
                {summary.rarest.gameName}
                {summary.rarest.description ? ` — ${summary.rarest.description}` : ''}
              </div>
            </div>
          </div>

          <span className="tp-rarity-chip">
            <img
              src={TIER_META[summary.rarest.tier].icon}
              alt={summary.rarest.tier}
              style={{ width: 15, height: 15, objectFit: 'contain' }}
            />
            {TIER_META[summary.rarest.tier].label}
            {summary.rarest.rarity !== null ? ` • ${summary.rarest.rarity.toFixed(1)}%` : ''}
          </span>
        </motion.section>
      )}

      {/* Dock de Teste Rápido do Overlay */}
      <section className="tp-panel">
        <div className="tp-panel-header">
          <div className="tp-panel-title-wrap">
            <Sparkles size={15} color="#a5b4fc" />
            <h2 className="tp-panel-title">Teste rápido do Overlay</h2>
          </div>
          <span style={{ fontSize: 12, color: 'rgba(228,228,231,0.45)' }}>
            Dispara uma prévia com som e animação PS5 no canto da tela
          </span>
        </div>

        <div className="tp-test-dock">
          {(['bronze', 'silver', 'gold', 'rare', 'platinum'] as TrophyTier[]).map((tier) => {
            const meta = TIER_META[tier]
            const isSent = sentTier === tier
            return (
              <button
                key={tier}
                type="button"
                onClick={() => handleTriggerTest(tier)}
                className={`tp-test-btn ${isSent ? 'is-sent' : ''}`}
                style={{ '--tp-tier-color': meta.color } as React.CSSProperties}
              >
                <img
                  src={meta.icon}
                  alt={meta.label}
                  style={{ width: 18, height: 18, objectFit: 'contain' }}
                />
                <span>{isSent ? 'Enviado!' : meta.label}</span>
                {isSent ? (
                  <Check size={13} />
                ) : (
                  <Play size={11} color="rgba(228,228,231,0.48)" />
                )}
              </button>
            )
          })}
        </div>
      </section>

      {/* Duas Colunas Principais */}
      <div className="tp-columns">
        {/* Coluna Esquerda: Conquistas Recentes */}
        <section className="tp-panel">
          <div className="tp-panel-header">
            <div className="tp-panel-title-wrap">
              <Trophy size={15} color="#facc15" />
              <h2 className="tp-panel-title">Conquistas Recentes</h2>
              <span className="tp-panel-count">{recent.length}</span>
            </div>
          </div>

          {recent.length === 0 ? (
            <div className="tp-empty">
              <Trophy size={26} color="#52525b" />
              <div className="tp-empty-title">Nenhuma conquista registrada ainda</div>
              <span>Abra um jogo da Steam para sincronizar automaticamente.</span>
            </div>
          ) : (
            <div className="tp-list">
              {recent.map((ach, idx) => {
                const meta = TIER_META[ach.tier]
                const gameName = gameNameMap.get(ach.appId)
                return (
                  <motion.div
                    key={ach.id}
                    className="tp-recent-item"
                    style={{ '--tp-tier-color': meta.color } as React.CSSProperties}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: Math.min(idx * 0.035, 0.25) }}
                  >
                    <img
                      src={ach.iconUrl || meta.icon}
                      alt={ach.displayName}
                      className="tp-recent-icon"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = meta.icon
                      }}
                    />

                    <div className="tp-recent-body">
                      <div className="tp-item-title-row">
                        <span className="tp-item-title">{ach.displayName}</span>
                      </div>
                      <div className="tp-item-sub">{ach.description || ach.apiName}</div>
                      <div className="tp-item-meta">
                        {gameName && <span>{gameName}</span>}
                        {gameName && ach.unlockedAt && <span>•</span>}
                        {ach.unlockedAt && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={10} />
                            {formatRelativeDate(ach.unlockedAt)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="tp-recent-right">
                      <img
                        src={meta.icon}
                        alt={meta.label}
                        style={{ width: 22, height: 22, objectFit: 'contain' }}
                      />
                      <span className="tp-points-pill">+{meta.points} pts</span>
                    </div>
                  </motion.div>
                )
              })}
            </div>
          )}
        </section>

        {/* Coluna Direita: Biblioteca Steam */}
        <section className="tp-panel">
          <div className="tp-panel-header">
            <div className="tp-panel-title-wrap">
              <Gamepad2 size={15} color="#38bdf8" />
              <h2 className="tp-panel-title">Biblioteca Steam</h2>
              <span className="tp-panel-count">{games.length}</span>
            </div>

            <div className="tp-segmented" role="tablist" aria-label="Filtro da biblioteca">
              <button
                type="button"
                className={`tp-seg-btn ${libraryFilter === 'tracked' ? 'is-active' : ''}`}
                onClick={() => setLibraryFilter('tracked')}
              >
                Com conquistas
              </button>
              <button
                type="button"
                className={`tp-seg-btn ${libraryFilter === 'all' ? 'is-active' : ''}`}
                onClick={() => setLibraryFilter('all')}
              >
                Todos
              </button>
            </div>
          </div>

          {displayedGames.length === 0 ? (
            <div className="tp-empty">
              <Gamepad2 size={26} color="#52525b" />
              <div className="tp-empty-title">Nenhum jogo encontrado</div>
              <span>Clique em &ldquo;Reescanear Steam&rdquo; para procurar bibliotecas locais.</span>
            </div>
          ) : (
            <div className="tp-list">
              {displayedGames.map((game) => {
                const hasAch = game.totalAchievements > 0
                const pct = hasAch
                  ? Math.round((game.unlockedAchievements / game.totalAchievements) * 100)
                  : 0
                const isComplete = hasAch && pct === 100

                return (
                  <div key={game.appId} className="tp-game-card">
                    <GameThumb appId={game.appId} name={game.name} />

                    <div className="tp-game-body">
                      <div className="tp-game-row">
                        <span className="tp-item-title">{game.name}</span>
                        <span
                          className={`tp-game-progress-text ${isComplete ? 'is-complete' : ''}`}
                        >
                          {hasAch
                            ? `${game.unlockedAchievements}/${game.totalAchievements} (${pct}%)`
                            : `ID ${game.appId}`}
                        </span>
                      </div>

                      {hasAch ? (
                        <div className="tp-progress-track">
                          <div
                            className={`tp-progress-fill ${isComplete ? 'is-complete' : ''}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      ) : (
                        <span style={{ fontSize: 11, color: 'rgba(228,228,231,0.36)' }}>
                          Sem conquistas sincronizadas
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
