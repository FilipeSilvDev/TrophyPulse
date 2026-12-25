import { useEffect, useMemo, useState } from 'react'
import { Search, Trophy, Lock, CheckCircle2, Filter, RefreshCw } from 'lucide-react'
import type { AchievementWithGame, TrophyTier } from '../../../shared/ipc'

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

const tierLabels: Record<TrophyTier, string> = {
  bronze: 'Bronze',
  silver: 'Prata',
  gold: 'Ouro',
  platinum: 'Platina',
  rare: 'Rara'
}

interface StoredGame {
  appId: number
  name: string
  iconUrl: string | null
  lastPlayed: number | null
  totalAchievements: number
  unlockedAchievements: number
}

function formatDate(timestamp: number | null): string {
  if (!timestamp) return '—'
  const ms = timestamp > 1e12 ? timestamp : timestamp * 1000
  return new Date(ms).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export function AchievementsPage(): React.JSX.Element {
  const [achievements, setAchievements] = useState<AchievementWithGame[]>([])
  const [games, setGames] = useState<StoredGame[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [selectedAppId, setSelectedAppId] = useState<number | 'all'>('all')
  const [selectedTier, setSelectedTier] = useState<TrophyTier | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'unlocked' | 'locked'>('all')

  const loadData = async (): Promise<void> => {
    setLoading(true)
    try {
      const [allAchievements, storedGames] = await Promise.all([
        window.trophypulse.getAllAchievements(),
        window.trophypulse.getGames()
      ])
      setAchievements(allAchievements)
      setGames(storedGames.filter((g) => g.totalAchievements > 0))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return achievements.filter((ach) => {
      if (selectedAppId !== 'all' && ach.appId !== selectedAppId) return false
      if (selectedTier !== 'all' && ach.tier !== selectedTier) return false
      if (statusFilter === 'unlocked' && !ach.unlocked) return false
      if (statusFilter === 'locked' && ach.unlocked) return false
      if (q) {
        const hay = `${ach.displayName} ${ach.description} ${ach.gameName}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [achievements, search, selectedAppId, selectedTier, statusFilter])

  const unlockedCount = useMemo(
    () => filtered.filter((a) => a.unlocked).length,
    [filtered]
  )

  return (
    <div style={styles.container}>
      {/* Header */}
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Conquistas</h1>
          <p style={styles.subtitle}>
            Explore todas as conquistas sincronizadas localmente com filtros por jogo e raridade.
          </p>
        </div>

        <button onClick={loadData} disabled={loading} style={styles.refreshBtn}>
          <RefreshCw
            size={15}
            style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }}
          />
          Atualizar
        </button>
      </header>

      {/* Resumo */}
      <section style={styles.statsRow}>
        <div style={styles.statCard}>
          <Trophy size={16} color="#a1a1aa" />
          <span style={styles.statLabel}>Exibindo</span>
          <strong style={styles.statValue}>{filtered.length}</strong>
        </div>
        <div style={styles.statCard}>
          <CheckCircle2 size={16} color="#4ade80" />
          <span style={styles.statLabel}>Desbloqueadas</span>
          <strong style={styles.statValue}>{unlockedCount}</strong>
        </div>
        <div style={styles.statCard}>
          <Lock size={16} color="#71717a" />
          <span style={styles.statLabel}>Bloqueadas</span>
          <strong style={styles.statValue}>{filtered.length - unlockedCount}</strong>
        </div>
      </section>

      {/* Barra de filtros */}
      <section style={styles.filtersBar}>
        <div style={styles.searchBox}>
          <Search size={15} color="#71717a" />
          <input
            type="text"
            placeholder="Buscar conquista, descrição ou jogo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={styles.searchInput}
          />
        </div>

        <div style={styles.selectGroup}>
          <Filter size={14} color="#71717a" />
          <select
            value={selectedAppId}
            onChange={(e) =>
              setSelectedAppId(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            style={styles.select}
          >
            <option value="all">Todos os jogos</option>
            {games.map((g) => (
              <option key={g.appId} value={g.appId}>
                {g.name} ({g.unlockedAchievements}/{g.totalAchievements})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'unlocked' | 'locked')
            }
            style={styles.select}
          >
            <option value="all">Todos os status</option>
            <option value="unlocked">Desbloqueadas</option>
            <option value="locked">Bloqueadas</option>
          </select>
        </div>
      </section>

      {/* Pills de Raridade */}
      <div style={styles.tierPills}>
        <button
          onClick={() => setSelectedTier('all')}
          style={{
            ...styles.pill,
            ...(selectedTier === 'all' ? styles.pillActive : {})
          }}
        >
          Todas
        </button>
        {(['bronze', 'silver', 'gold', 'rare', 'platinum'] as TrophyTier[]).map((tier) => (
          <button
            key={tier}
            onClick={() => setSelectedTier(tier)}
            style={{
              ...styles.pill,
              ...(selectedTier === tier ? styles.pillActive : {})
            }}
          >
            <img src={tierIcons[tier]} alt={tier} style={styles.pillIcon} />
            {tierLabels[tier]}
          </button>
        ))}
      </div>

      {/* Lista de Conquistas */}
      {loading ? (
        <div style={styles.emptyBox}>Carregando conquistas...</div>
      ) : filtered.length === 0 ? (
        <div style={styles.emptyBox}>
          Nenhuma conquista encontrada para os filtros selecionados.
        </div>
      ) : (
        <div style={styles.list}>
          {filtered.map((ach) => (
            <div
              key={ach.id}
              style={{
                ...styles.card,
                opacity: ach.unlocked ? 1 : 0.62
              }}
            >
              <img
                src={ach.iconUrl || tierIcons[ach.tier]}
                alt={ach.displayName}
                style={{
                  ...styles.icon,
                  filter: ach.unlocked ? 'none' : 'grayscale(100%)'
                }}
                onError={(e) => {
                  e.currentTarget.src = tierIcons[ach.tier]
                }}
              />

              <div style={styles.info}>
                <div style={styles.titleRow}>
                  <span style={styles.achTitle}>{ach.displayName}</span>
                  <span style={styles.gameBadge}>{ach.gameName}</span>
                </div>
                <div style={styles.achDesc}>
                  {ach.description || 'Sem descrição disponível.'}
                </div>
              </div>

              <div style={styles.metaRight}>
                <div style={styles.tierRow}>
                  <img
                    src={tierIcons[ach.tier]}
                    alt={ach.tier}
                    style={{ width: 20, height: 20, objectFit: 'contain' }}
                  />
                  <span style={styles.tierText}>
                    {tierLabels[ach.tier]}
                    {ach.rarity !== null ? ` • ${ach.rarity.toFixed(1)}%` : ''}
                  </span>
                </div>
                <div style={styles.dateText}>
                  {ach.unlocked ? formatDate(ach.unlockedAt) : 'Bloqueada'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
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
  refreshBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '9px 14px',
    borderRadius: 10,
    border: '1px solid rgba(255, 255, 255, 0.12)',
    background: 'rgba(255, 255, 255, 0.06)',
    color: '#f4f4f5',
    fontSize: 13,
    cursor: 'pointer'
  },
  statsRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 12
  },
  statCard: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 16px',
    borderRadius: 12,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.07)'
  },
  statLabel: {
    fontSize: 13,
    color: 'rgba(228, 228, 231, 0.6)'
  },
  statValue: {
    fontSize: 15,
    color: '#f4f4f5',
    fontWeight: 600
  },
  filtersBar: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 12,
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  searchBox: {
    flex: '1 1 280px',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '9px 14px',
    borderRadius: 10,
    background: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(255, 255, 255, 0.08)'
  },
  searchInput: {
    flex: 1,
    border: 'none',
    outline: 'none',
    background: 'transparent',
    color: '#f4f4f5',
    fontSize: 13.5
  },
  selectGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap'
  },
  select: {
    padding: '9px 12px',
    borderRadius: 10,
    border: '1px solid rgba(255, 255, 255, 0.1)',
    background: '#1c1d23',
    color: '#f4f4f5',
    fontSize: 13,
    cursor: 'pointer'
  },
  tierPills: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8
  },
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    padding: '7px 13px',
    borderRadius: 99,
    border: '1px solid rgba(255, 255, 255, 0.08)',
    background: 'rgba(255, 255, 255, 0.03)',
    color: 'rgba(228, 228, 231, 0.72)',
    fontSize: 12.5,
    cursor: 'pointer'
  },
  pillActive: {
    background: 'rgba(56, 189, 248, 0.16)',
    borderColor: 'rgba(56, 189, 248, 0.45)',
    color: '#e0f2fe'
  },
  pillIcon: {
    width: 15,
    height: 15,
    objectFit: 'contain'
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10
  },
  card: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    padding: '12px 16px',
    borderRadius: 12,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.07)'
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 8,
    objectFit: 'cover',
    flexShrink: 0,
    background: 'rgba(0,0,0,0.3)'
  },
  info: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 3
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap'
  },
  achTitle: {
    fontSize: 14.5,
    fontWeight: 600,
    color: '#f4f4f5'
  },
  gameBadge: {
    fontSize: 11,
    padding: '2px 8px',
    borderRadius: 99,
    background: 'rgba(255, 255, 255, 0.08)',
    color: 'rgba(228, 228, 231, 0.72)'
  },
  achDesc: {
    fontSize: 12.5,
    color: 'rgba(228, 228, 231, 0.56)',
    lineHeight: 1.35
  },
  metaRight: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 4,
    flexShrink: 0
  },
  tierRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  },
  tierText: {
    fontSize: 12.5,
    color: '#f4f4f5',
    fontWeight: 500
  },
  dateText: {
    fontSize: 11.5,
    color: 'rgba(228, 228, 231, 0.45)'
  },
  emptyBox: {
    padding: 36,
    textAlign: 'center',
    borderRadius: 14,
    background: 'rgba(255, 255, 255, 0.025)',
    border: '1px solid rgba(255, 255, 255, 0.06)',
    color: 'rgba(228, 228, 231, 0.5)',
    fontSize: 13.5
  }
}
