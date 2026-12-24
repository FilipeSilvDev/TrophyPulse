import { useEffect, useState, useCallback } from 'react'
import {
  Gamepad2,
  RefreshCw,
  Trophy,
  Play,
  Sparkles,
  CheckCircle2,
  Radio
} from 'lucide-react'
import type {
  AppStatus,
  RecentAchievement,
  SteamInfo,
  TrophyTier
} from '../../../shared/ipc'

import trophyBronze from '../img/trophy-bronze.png'
import trophySilver from '../img/trophy-silver.png'
import trophyGold from '../img/trophy-gold.png'
import trophyPlatinum from '../img/trophy-platinum.png'
import trophyRare from '../img/trophy-rare.png'

const tierIcons: Record<TrophyTier, string> = {
  bronze: trophyBronze,
  silver: trophySilver,
  gold: trophyGold,
  platinum: trophyPlatinum,
  rare: trophyRare
}

interface StoredGame {
  appId: number
  name: string
  iconUrl: string | null
  lastPlayed: number | null
  totalAchievements: number
  unlockedAchievements: number
}

export function HomePage(): React.JSX.Element {
  const [status, setStatus] = useState<AppStatus | null>(null)
  const [steamInfo, setSteamInfo] = useState<SteamInfo | null>(null)
  const [games, setGames] = useState<StoredGame[]>([])
  const [activeAppId, setActiveAppId] = useState<number | null>(null)
  const [recent, setRecent] = useState<RecentAchievement[]>([])
  const [scanning, setScanning] = useState(false)

  const loadData = useCallback(async () => {
    const [appStatus, storedGames, runningId, recentList] = await Promise.all([
      window.trophypulse.getAppStatus(),
      window.trophypulse.getGames(),
      window.trophypulse.getActiveAppId(),
      window.trophypulse.getRecentAchievements(8).catch(() => [])
    ])
    setStatus(appStatus)
    setGames(storedGames)
    setActiveAppId(runningId)
    setRecent(recentList)
  }, [])

  const handleScanSteam = useCallback(async () => {
    setScanning(true)
    try {
      const info = await window.trophypulse.scanSteam()
      setSteamInfo(info)
      await loadData()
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

  const activeGame = games.find((g) => g.appId === activeAppId)
  const totalUnlocked = games.reduce((sum, g) => sum + g.unlockedAchievements, 0)

  return (
    <div style={styles.container}>
      {/* Header */}
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>
            {steamInfo?.user?.personaName
              ? `Olá, ${steamInfo.user.personaName}`
              : 'Bem-vindo ao TrophyPulse'}
          </h1>
          <p style={styles.subtitle}>
            Acompanhando conquistas localmente sem precisar de API Key.
          </p>
        </div>

        <button
          onClick={handleScanSteam}
          disabled={scanning}
          style={styles.primaryButton}
        >
          <RefreshCw
            size={15}
            style={{
              animation: scanning ? 'spin 1s linear infinite' : 'none'
            }}
          />
          {scanning ? 'Escaneando...' : 'Reescanear Steam'}
        </button>
      </header>

      {/* Banner de Jogo Ativo */}
      <section
        style={{
          ...styles.activeBanner,
          borderColor: activeAppId
            ? 'rgba(56, 189, 248, 0.35)'
            : 'rgba(255, 255, 255, 0.08)'
        }}
      >
        <div style={styles.activeLeft}>
          <div
            style={{
              ...styles.statusDot,
              background: activeAppId ? '#38bdf8' : '#71717a',
              boxShadow: activeAppId ? '0 0 12px rgba(56,189,248,0.8)' : 'none'
            }}
          />
          <div>
            <div style={styles.activeLabel}>
              {activeAppId ? 'Monitorando agora' : 'Aguardando jogo'}
            </div>
            <div style={styles.activeGameName}>
              {activeGame
                ? activeGame.name
                : activeAppId
                  ? `AppID ${activeAppId}`
                  : 'Abra um jogo da Steam para iniciar o rastreamento automático'}
            </div>
          </div>
        </div>
        <Radio size={18} color={activeAppId ? '#38bdf8' : '#71717a'} />
      </section>

      {/* Cards de resumo */}
      <section style={styles.statsGrid}>
        <div style={styles.statCard}>
          <div style={styles.statHeader}>
            <Gamepad2 size={16} color="#a1a1aa" />
            <span>Jogos na Biblioteca</span>
          </div>
          <div style={styles.statValue}>{games.length}</div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statHeader}>
            <Trophy size={16} color="#facc15" />
            <span>Conquistas Registradas</span>
          </div>
          <div style={styles.statValue}>{totalUnlocked}</div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statHeader}>
            <CheckCircle2 size={16} color="#4ade80" />
            <span>Ambiente</span>
          </div>
          <div style={{ ...styles.statValue, fontSize: 18 }}>
            {status ? `${status.platform} • ${status.isWayland ? 'Wayland' : 'X11'}` : '—'}
          </div>
        </div>
      </section>

      {/* Teste rápido do Overlay */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <Sparkles size={16} color="#a1a1aa" />
          <h2 style={styles.sectionTitle}>Teste rápido do Overlay</h2>
        </div>
        <div style={styles.testButtons}>
          {(['bronze', 'silver', 'gold', 'platinum', 'rare'] as TrophyTier[]).map((tier) => (
            <button
              key={tier}
              onClick={() => window.trophypulse.triggerTestNotification(tier)}
              style={styles.tierButton}
            >
              <img src={tierIcons[tier]} alt={tier} style={styles.tierIcon} />
              <span style={{ textTransform: 'capitalize' }}>{tier}</span>
              <Play size={12} color="#71717a" />
            </button>
          ))}
        </div>
      </section>

      {/* Duas colunas: Recentes e Jogos */}
      <div style={styles.columns}>
        <section style={styles.panel}>
          <h2 style={styles.panelTitle}>Conquistas Recentes</h2>
          {recent.length === 0 ? (
            <p style={styles.emptyText}>
              Nenhuma conquista registrada ainda. Abra um jogo para sincronizar!
            </p>
          ) : (
            <div style={styles.list}>
              {recent.map((ach) => (
                <div key={ach.id} style={styles.listItem}>
                  <img
                    src={ach.iconUrl || tierIcons[ach.tier]}
                    alt={ach.displayName}
                    style={styles.achIcon}
                    onError={(e) => {
                      e.currentTarget.src = tierIcons[ach.tier]
                    }}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={styles.itemTitle}>{ach.displayName}</div>
                    <div style={styles.itemSub}>{ach.description || ach.apiName}</div>
                  </div>
                  <img
                    src={tierIcons[ach.tier]}
                    alt={ach.tier}
                    style={{ width: 20, height: 20, objectFit: 'contain' }}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={styles.panel}>
          <h2 style={styles.panelTitle}>Biblioteca Steam ({games.length})</h2>
          {games.length === 0 ? (
            <p style={styles.emptyText}>Nenhum jogo encontrado ainda.</p>
          ) : (
            <div style={styles.list}>
              {games.slice(0, 12).map((game) => {
                const progress =
                  game.totalAchievements > 0
                    ? Math.round((game.unlockedAchievements / game.totalAchievements) * 100)
                    : 0
                return (
                  <div key={game.appId} style={styles.gameItem}>
                    <div style={styles.gameRow}>
                      <span style={styles.itemTitle}>{game.name}</span>
                      <span style={styles.itemSub}>
                        {game.totalAchievements > 0
                          ? `${game.unlockedAchievements}/${game.totalAchievements} (${progress}%)`
                          : `ID ${game.appId}`}
                      </span>
                    </div>
                    {game.totalAchievements > 0 && (
                      <div style={styles.progressTrack}>
                        <div
                          style={{
                            ...styles.progressFill,
                            width: `${progress}%`
                          }}
                        />
                      </div>
                    )}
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

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
    maxWidth: 1120,
    margin: '0 auto',
    padding: '28px 32px'
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16
  },
  title: {
    fontSize: 26,
    fontWeight: 600,
    color: '#f4f4f5',
    letterSpacing: '-0.02em'
  },
  subtitle: {
    fontSize: 13,
    color: 'rgba(228, 228, 231, 0.55)',
    marginTop: 2
  },
  primaryButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '9px 16px',
    borderRadius: 10,
    border: '1px solid rgba(255, 255, 255, 0.12)',
    background: 'rgba(255, 255, 255, 0.08)',
    color: '#f4f4f5',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer'
  },
  activeBanner: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '14px 18px',
    borderRadius: 14,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.08)'
  },
  activeLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 14
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: '50%'
  },
  activeLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: 'rgba(228, 228, 231, 0.5)'
  },
  activeGameName: {
    fontSize: 15,
    fontWeight: 500,
    color: '#f4f4f5'
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 14
  },
  statCard: {
    padding: '16px 18px',
    borderRadius: 14,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.07)'
  },
  statHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 12,
    color: 'rgba(228, 228, 231, 0.55)',
    marginBottom: 8
  },
  statValue: {
    fontSize: 26,
    fontWeight: 600,
    color: '#f4f4f5'
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 500,
    color: 'rgba(244, 244, 245, 0.85)'
  },
  testButtons: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 10
  },
  tierButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 14px',
    borderRadius: 10,
    border: '1px solid rgba(255, 255, 255, 0.08)',
    background: 'rgba(255, 255, 255, 0.04)',
    color: '#f4f4f5',
    fontSize: 13,
    cursor: 'pointer'
  },
  tierIcon: {
    width: 18,
    height: 18,
    objectFit: 'contain'
  },
  columns: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: 16
  },
  panel: {
    padding: '18px 20px',
    borderRadius: 14,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.07)'
  },
  panelTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: '#f4f4f5',
    marginBottom: 14
  },
  emptyText: {
    fontSize: 13,
    color: 'rgba(228, 228, 231, 0.45)'
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10
  },
  listItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '8px 10px',
    borderRadius: 10,
    background: 'rgba(255, 255, 255, 0.025)'
  },
  achIcon: {
    width: 36,
    height: 36,
    borderRadius: 6,
    objectFit: 'cover',
    flexShrink: 0
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: 500,
    color: '#f4f4f5',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  itemSub: {
    fontSize: 12,
    color: 'rgba(228, 228, 231, 0.5)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  gameItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    padding: '8px 10px',
    borderRadius: 10,
    background: 'rgba(255, 255, 255, 0.025)'
  },
  gameRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12
  },
  progressTrack: {
    width: '100%',
    height: 4,
    borderRadius: 99,
    background: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
    background: 'linear-gradient(90deg, #38bdf8, #818cf8)'
  }
}
