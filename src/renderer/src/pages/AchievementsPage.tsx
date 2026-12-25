import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  Clock,
  Filter,
  Gamepad2,
  LayoutGrid,
  List,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  X
} from 'lucide-react'
import type { AchievementWithGame, TrophyTier } from '../../../shared/ipc'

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

type SortOption = 'recent' | 'rarest' | 'common' | 'alpha' | 'game'
type ViewMode = 'list' | 'grid'

interface StoredGame {
  appId: number
  name: string
  iconUrl: string | null
  lastPlayed: number | null
  totalAchievements: number
  unlockedAchievements: number
}

const PAGE_CHUNK = 60

function formatNumber(n: number): string {
  return new Intl.NumberFormat('pt-BR').format(n)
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
  const [sortBy, setSortBy] = useState<SortOption>('recent')
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [visibleLimit, setVisibleLimit] = useState(PAGE_CHUNK)
  const [bannerImgFailed, setBannerImgFailed] = useState(false)

  const loadData = async (): Promise<void> => {
    setLoading(true)
    try {
      const [allAchievements, storedGames] = await Promise.all([
        window.trophypulse.getAllAchievements(),
        window.trophypulse.getGames()
      ])
      setAchievements(allAchievements)
      setGames(
        storedGames
          .filter((g) => g.totalAchievements > 0)
          .sort((a, b) => a.name.localeCompare(b.name))
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Reseta fallback da capa e paginação quando filtros mudam
  useEffect(() => {
    setBannerImgFailed(false)
  }, [selectedAppId])

  useEffect(() => {
    setVisibleLimit(PAGE_CHUNK)
  }, [search, selectedAppId, selectedTier, statusFilter, sortBy])

  // Base filtrada sem tier (para os contadores nos cards de raridade refletirem a busca/jogo/status)
  const baseFiltered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return achievements.filter((ach) => {
      if (selectedAppId !== 'all' && ach.appId !== selectedAppId) return false
      if (statusFilter === 'unlocked' && !ach.unlocked) return false
      if (statusFilter === 'locked' && ach.unlocked) return false
      if (q) {
        const hay = `${ach.displayName} ${ach.description} ${ach.gameName}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [achievements, search, selectedAppId, statusFilter])

  const tierCounts = useMemo(() => {
    const counts: Record<TrophyTier, number> = {
      bronze: 0,
      silver: 0,
      gold: 0,
      rare: 0,
      platinum: 0
    }
    for (const ach of baseFiltered) {
      counts[ach.tier]++
    }
    return counts
  }, [baseFiltered])

  const filtered = useMemo(() => {
    const list =
      selectedTier === 'all'
        ? baseFiltered
        : baseFiltered.filter((ach) => ach.tier === selectedTier)

    const sorted = [...list].sort((a, b) => {
      switch (sortBy) {
        case 'rarest': {
          const ra = a.rarity ?? 999
          const rb = b.rarity ?? 999
          if (ra !== rb) return ra - rb
          return a.displayName.localeCompare(b.displayName)
        }
        case 'common': {
          const ra = a.rarity ?? -1
          const rb = b.rarity ?? -1
          if (ra !== rb) return rb - ra
          return a.displayName.localeCompare(b.displayName)
        }
        case 'alpha':
          return a.displayName.localeCompare(b.displayName)
        case 'game': {
          const gDiff = a.gameName.localeCompare(b.gameName)
          if (gDiff !== 0) return gDiff
          return Number(b.unlocked) - Number(a.unlocked)
        }
        case 'recent':
        default: {
          if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1
          const ta = a.unlockedAt ?? 0
          const tb = b.unlockedAt ?? 0
          if (ta !== tb) return tb - ta
          return (a.rarity ?? 999) - (b.rarity ?? 999)
        }
      }
    })

    return sorted
  }, [baseFiltered, selectedTier, sortBy])

  const unlockedCount = useMemo(() => filtered.filter((a) => a.unlocked).length, [filtered])
  const completionPct =
    filtered.length > 0 ? Math.round((unlockedCount / filtered.length) * 100) : 0
  const pointsInView = useMemo(
    () =>
      filtered.reduce((sum, a) => sum + (a.unlocked ? TIER_META[a.tier].points : 0), 0),
    [filtered]
  )

  const selectedGame = useMemo(
    () => (selectedAppId === 'all' ? null : games.find((g) => g.appId === selectedAppId) ?? null),
    [games, selectedAppId]
  )

  const hasActiveFilters =
    search.trim().length > 0 ||
    selectedAppId !== 'all' ||
    selectedTier !== 'all' ||
    statusFilter !== 'all'

  const clearFilters = (): void => {
    setSearch('')
    setSelectedAppId('all')
    setSelectedTier('all')
    setStatusFilter('all')
  }

  const visibleItems = filtered.slice(0, visibleLimit)
  const remainingCount = Math.max(0, filtered.length - visibleItems.length)

  return (
    <div className="tp-page">
      {/* Header Principal */}
      <motion.header
        className="tp-hero"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="tp-hero-top">
          <div className="tp-hero-identity">
            <span className="tp-eyebrow">
              <Trophy size={12} color="#facc15" />
              Catálogo Local • SQLite
            </span>
            <h1 className="tp-hero-title">Conquistas</h1>
            <p className="tp-hero-subtitle">
              Explore, filtre por raridade e acompanhe seu progresso em todos os jogos sincronizados.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {hasActiveFilters && (
              <button type="button" onClick={clearFilters} className="tp-btn tp-btn-ghost">
                <RotateCcw size={14} />
                Limpar filtros
              </button>
            )}
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="tp-btn tp-btn-accent"
            >
              <RefreshCw size={15} className={loading ? 'tp-spin' : undefined} />
              Atualizar
            </button>
          </div>
        </div>

        {/* Barra de Conclusão da Seleção */}
        <div className="tp-hero-xp">
          <div className="tp-xp-meta">
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#fafafa' }}>
                <CheckCircle2 size={14} color="#4ade80" />
                <strong>{formatNumber(unlockedCount)}</strong> desbloqueadas
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'rgba(228,228,231,0.58)' }}>
                <Lock size={13} />
                {formatNumber(filtered.length - unlockedCount)} bloqueadas
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#a5b4fc' }}>
                <Sparkles size={13} />
                {formatNumber(pointsInView)} pts somados
              </span>
            </div>

            <span style={{ fontWeight: 700, color: '#e0f2fe', fontSize: 13 }}>
              {completionPct}% concluído
            </span>
          </div>

          <div className="tp-xp-track">
            <div className="tp-xp-fill" style={{ width: `${completionPct}%` }} />
          </div>
        </div>
      </motion.header>

      {/* Banner Cinematográfico quando um Jogo Específico está selecionado */}
      {selectedGame && (
        <motion.section
          className="tp-game-banner"
          initial={{ opacity: 0, scale: 0.99 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
        >
          {!bannerImgFailed && (
            <img
              src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${selectedGame.appId}/header.jpg`}
              alt=""
              className="tp-game-banner-bg"
              onError={() => setBannerImgFailed(true)}
            />
          )}
          <div className="tp-game-banner-overlay" />

          <div className="tp-game-banner-content">
            {!bannerImgFailed ? (
              <img
                src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${selectedGame.appId}/header.jpg`}
                alt={selectedGame.name}
                className="tp-game-banner-cover"
                onError={() => setBannerImgFailed(true)}
              />
            ) : (
              <div
                className="tp-game-cover-fallback"
                style={{ width: 112, height: 64, borderRadius: 10 }}
              >
                <Gamepad2 size={24} />
              </div>
            )}

            <div style={{ minWidth: 0 }}>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: '#7dd3fc'
                }}
              >
                AppID {selectedGame.appId}
              </span>
              <h2
                style={{
                  fontSize: 21,
                  fontWeight: 700,
                  color: '#fafafa',
                  letterSpacing: '-0.02em',
                  marginTop: 2
                }}
              >
                {selectedGame.name}
              </h2>
              <p style={{ fontSize: 12.5, color: 'rgba(228,228,231,0.62)', marginTop: 2 }}>
                {selectedGame.unlockedAchievements === selectedGame.totalAchievements
                  ? 'Platinado — todas as conquistas desbloqueadas!'
                  : `Faltam ${selectedGame.totalAchievements - selectedGame.unlockedAchievements} conquista(s) para 100%`}
              </p>
            </div>
          </div>

          <div className="tp-game-banner-stats">
            <div style={{ fontSize: 22, fontWeight: 700, color: '#fafafa' }}>
              {selectedGame.unlockedAchievements}
              <span style={{ fontSize: 14, color: 'rgba(228,228,231,0.5)', fontWeight: 500 }}>
                {' '}
                / {selectedGame.totalAchievements}
              </span>
            </div>
            <div className="tp-progress-track" style={{ width: '100%' }}>
              <div
                className={`tp-progress-fill ${
                  selectedGame.unlockedAchievements === selectedGame.totalAchievements
                    ? 'is-complete'
                    : ''
                }`}
                style={{
                  width: `${
                    selectedGame.totalAchievements > 0
                      ? Math.round(
                          (selectedGame.unlockedAchievements / selectedGame.totalAchievements) * 100
                        )
                      : 0
                  }%`
                }}
              />
            </div>
          </div>
        </motion.section>
      )}

      {/* Cards Interativos de Raridade com Contagem */}
      <section className="tp-tier-filter-grid" aria-label="Filtro por raridade">
        <button
          type="button"
          onClick={() => setSelectedTier('all')}
          className={`tp-tier-card ${selectedTier === 'all' ? 'is-active' : ''}`}
          style={{ '--tp-tier-color': '#38bdf8' } as React.CSSProperties}
        >
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 9,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(56, 189, 248, 0.14)',
              flexShrink: 0
            }}
          >
            <Filter size={15} color="#7dd3fc" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="tp-tier-card-count">{formatNumber(baseFiltered.length)}</div>
            <div className="tp-tier-card-label">Todas</div>
          </div>
        </button>

        {TIER_ORDER.map((tier) => {
          const meta = TIER_META[tier]
          return (
            <button
              key={tier}
              type="button"
              onClick={() => setSelectedTier(selectedTier === tier ? 'all' : tier)}
              className={`tp-tier-card ${selectedTier === tier ? 'is-active' : ''}`}
              style={{ '--tp-tier-color': meta.color } as React.CSSProperties}
            >
              <img src={meta.icon} alt={meta.label} className="tp-tier-card-icon" />
              <div style={{ minWidth: 0 }}>
                <div className="tp-tier-card-count">{formatNumber(tierCounts[tier])}</div>
                <div className="tp-tier-card-label">{meta.label}</div>
              </div>
            </button>
          )
        })}
      </section>

      {/* Barra de Busca, Filtros, Ordenação e Alternância de Visualização */}
      <section className="tp-toolbar">
        <div className="tp-search-box">
          <Search size={15} color="rgba(228,228,231,0.45)" />
          <input
            type="text"
            placeholder="Buscar conquista, descrição ou jogo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="tp-search-input"
          />
          {search && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => setSearch('')}
              className="tp-clear-btn"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="tp-select-wrap">
          <select
            value={selectedAppId}
            onChange={(e) =>
              setSelectedAppId(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="tp-select"
            aria-label="Filtrar por jogo"
          >
            <option value="all">Todos os jogos ({games.length})</option>
            {games.map((g) => (
              <option key={g.appId} value={g.appId}>
                {g.name} ({g.unlockedAchievements}/{g.totalAchievements})
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="tp-select-chevron" />
        </div>

        <div className="tp-select-wrap">
          <ArrowUpDown
            size={12}
            style={{
              position: 'absolute',
              left: 10,
              pointerEvents: 'none',
              color: 'rgba(228,228,231,0.45)'
            }}
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="tp-select"
            style={{ paddingLeft: 28 }}
            aria-label="Ordenar conquistas"
          >
            <option value="recent">Mais recentes</option>
            <option value="rarest">Mais raras primeiro</option>
            <option value="common">Mais comuns primeiro</option>
            <option value="alpha">Ordem alfabética (A–Z)</option>
            <option value="game">Agrupar por jogo</option>
          </select>
          <ChevronDown size={14} className="tp-select-chevron" />
        </div>

        <div className="tp-segmented" role="tablist" aria-label="Status">
          {(['all', 'unlocked', 'locked'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`tp-seg-btn ${statusFilter === st ? 'is-active' : ''}`}
            >
              {st === 'all' ? 'Todas' : st === 'unlocked' ? 'Obtidas' : 'Bloqueadas'}
            </button>
          ))}
        </div>

        <div className="tp-segmented" role="tablist" aria-label="Modo de visualização">
          <button
            type="button"
            title="Visualização em lista"
            onClick={() => setViewMode('list')}
            className={`tp-seg-btn ${viewMode === 'list' ? 'is-active' : ''}`}
            style={{ padding: '5px 8px' }}
          >
            <List size={15} />
          </button>
          <button
            type="button"
            title="Visualização em grade"
            onClick={() => setViewMode('grid')}
            className={`tp-seg-btn ${viewMode === 'grid' ? 'is-active' : ''}`}
            style={{ padding: '5px 8px' }}
          >
            <LayoutGrid size={15} />
          </button>
        </div>
      </section>

      {/* Linha de Contagem de Resultados */}
      {!loading && filtered.length > 0 && (
        <div className="tp-results-bar">
          <span>
            Exibindo <strong style={{ color: '#e4e4e7' }}>{visibleItems.length}</strong> de{' '}
            <strong style={{ color: '#e4e4e7' }}>{filtered.length}</strong> conquista(s)
          </span>
          {selectedTier !== 'all' && (
            <span style={{ color: TIER_META[selectedTier].color, fontWeight: 500 }}>
              Filtro ativo: {TIER_META[selectedTier].label}
            </span>
          )}
        </div>
      )}

      {/* Conteúdo Principal */}
      {loading ? (
        <div className={viewMode === 'grid' ? 'tp-ach-grid' : 'tp-ach-list'}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="tp-skeleton"
              style={{ height: viewMode === 'grid' ? 148 : 78 }}
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="tp-empty">
          <Search size={28} color="#52525b" />
          <div className="tp-empty-title">Nenhuma conquista encontrada</div>
          <span>Tente ajustar o termo de busca ou remover alguns filtros ativos.</span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="tp-btn tp-btn-accent"
              style={{ marginTop: 6 }}
            >
              <RotateCcw size={14} />
              Limpar todos os filtros
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        <div className="tp-ach-list">
          {visibleItems.map((ach, idx) => {
            const meta = TIER_META[ach.tier]
            const rarityPct = ach.rarity !== null ? Math.max(0, Math.min(100, ach.rarity)) : null

            return (
              <motion.article
                key={ach.id}
                className={`tp-ach-card ${ach.unlocked ? '' : 'is-locked'} ${
                  ach.tier === 'platinum' ? 'is-platinum' : ''
                }`}
                style={{ '--tp-tier-color': meta.color } as React.CSSProperties}
                initial={idx < 10 ? { opacity: 0, y: 6 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx < 10 ? idx * 0.025 : 0 }}
              >
                <div className="tp-ach-icon-wrap">
                  <img
                    src={ach.iconUrl || meta.icon}
                    alt={ach.displayName}
                    className="tp-ach-icon"
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = meta.icon
                    }}
                  />
                  {!ach.unlocked && (
                    <span className="tp-ach-lock-badge" title="Bloqueada">
                      <Lock size={10} />
                    </span>
                  )}
                </div>

                <div className="tp-ach-info">
                  <div className="tp-ach-title-row">
                    <span className="tp-ach-title">{ach.displayName}</span>
                    {selectedAppId === 'all' && (
                      <span className="tp-game-badge">{ach.gameName}</span>
                    )}
                  </div>
                  <div className="tp-ach-desc">
                    {ach.description || 'Sem descrição disponível.'}
                  </div>
                </div>

                <div className="tp-ach-right">
                  <span className="tp-rarity-chip">
                    <img
                      src={meta.icon}
                      alt={meta.label}
                      style={{ width: 15, height: 15, objectFit: 'contain' }}
                    />
                    {meta.label}
                    {ach.rarity !== null ? ` • ${ach.rarity.toFixed(1)}%` : ''}
                  </span>

                  {rarityPct !== null && (
                    <div className="tp-rarity-bar" title={`Raridade global: ${rarityPct.toFixed(1)}%`}>
                      <div className="tp-rarity-bar-fill" style={{ width: `${rarityPct}%` }} />
                    </div>
                  )}

                  <div className="tp-ach-date">
                    <span style={{ color: meta.color, fontWeight: 600 }}>+{meta.points} pts</span>
                    <span>•</span>
                    {ach.unlocked ? (
                      <>
                        <Clock size={10} />
                        {formatDate(ach.unlockedAt)}
                      </>
                    ) : (
                      <span>Bloqueada</span>
                    )}
                  </div>
                </div>
              </motion.article>
            )
          })}
        </div>
      ) : (
        <div className="tp-ach-grid">
          {visibleItems.map((ach, idx) => {
            const meta = TIER_META[ach.tier]
            return (
              <motion.article
                key={ach.id}
                className={`tp-ach-card tp-ach-card-grid ${ach.unlocked ? '' : 'is-locked'} ${
                  ach.tier === 'platinum' ? 'is-platinum' : ''
                }`}
                style={{ '--tp-tier-color': meta.color } as React.CSSProperties}
                initial={idx < 12 ? { opacity: 0, y: 8 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx < 12 ? idx * 0.025 : 0 }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div className="tp-ach-icon-wrap">
                    <img
                      src={ach.iconUrl || meta.icon}
                      alt={ach.displayName}
                      className="tp-ach-icon"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = meta.icon
                      }}
                    />
                    {!ach.unlocked && (
                      <span className="tp-ach-lock-badge" title="Bloqueada">
                        <Lock size={10} />
                      </span>
                    )}
                  </div>

                  <div className="tp-ach-info">
                    <div className="tp-ach-title">{ach.displayName}</div>
                    {selectedAppId === 'all' && (
                      <span className="tp-game-badge" style={{ width: 'fit-content' }}>
                        {ach.gameName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="tp-ach-desc" style={{ flex: 1 }}>
                  {ach.description || 'Sem descrição disponível.'}
                </div>

                <div className="tp-ach-grid-footer">
                  <span className="tp-rarity-chip" style={{ padding: '4px 9px', fontSize: 11.5 }}>
                    <img
                      src={meta.icon}
                      alt={meta.label}
                      style={{ width: 13, height: 13, objectFit: 'contain' }}
                    />
                    {meta.label}
                    {ach.rarity !== null ? ` • ${ach.rarity.toFixed(1)}%` : ''}
                  </span>

                  <div className="tp-ach-date">
                    {ach.unlocked ? (
                      <span style={{ color: meta.color, fontWeight: 600 }}>+{meta.points} pts</span>
                    ) : (
                      <span>Bloqueada</span>
                    )}
                  </div>
                </div>
              </motion.article>
            )
          })}
        </div>
      )}

      {/* Botão Mostrar Mais (bibliotecas grandes) */}
      {!loading && remainingCount > 0 && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}>
          <button
            type="button"
            className="tp-btn"
            onClick={() => setVisibleLimit((prev) => prev + PAGE_CHUNK)}
          >
            Mostrar mais ({Math.min(PAGE_CHUNK, remainingCount)} de {remainingCount} restantes)
          </button>
        </div>
      )}
    </div>
  )
}
