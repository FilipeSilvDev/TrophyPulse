import { getDatabase } from './index'
import type { TrophyTier } from '../../shared/ipc'

export interface AchievementRecord {
  id: string
  appId: number
  apiName: string
  displayName: string
  description: string
  iconUrl: string | null
  rarity: number | null
  tier: TrophyTier
  unlocked: boolean
  unlockedAt: number | null
  notified: boolean
}

export interface AchievementWithGame extends AchievementRecord {
  gameName: string
}

export function ensureGameExists(appId: number, name: string): void {
  const db = getDatabase()
  db.prepare(
    `
    INSERT INTO games (app_id, name, last_played)
    VALUES (?, ?, ?)
    ON CONFLICT(app_id) DO UPDATE SET
      last_played = MAX(COALESCE(games.last_played, 0), excluded.last_played)
  `
  ).run(appId, name, Math.floor(Date.now() / 1000))
}

export function syncAchievementsInitialState(
  appId: number,
  items: Array<{
    id: string
    apiName: string
    displayName: string
    description: string
    iconUrl?: string
    rarity?: number
    tier: TrophyTier
    unlocked: boolean
    unlockedAt: number | null
  }>
): void {
  const db = getDatabase()

  const upsertStmt = db.prepare(`
    INSERT INTO achievements (
      id, app_id, api_name, display_name, description, icon_url,
      rarity, tier, unlocked, unlocked_at, notified
    )
    VALUES (
      @id, @appId, @apiName, @displayName, @description, @iconUrl,
      @rarity, @tier, @unlocked, @unlockedAt, @notified
    )
    ON CONFLICT(id) DO UPDATE SET
      display_name = excluded.display_name,
      description = excluded.description,
      icon_url = COALESCE(excluded.icon_url, achievements.icon_url),
      rarity = COALESCE(excluded.rarity, achievements.rarity),
      tier = excluded.tier,
      unlocked = MAX(achievements.unlocked, excluded.unlocked),
      unlocked_at = COALESCE(achievements.unlocked_at, excluded.unlocked_at)
  `)

  const updateGameCounts = db.prepare(`
    UPDATE games
    SET
      total_achievements = (SELECT COUNT(*) FROM achievements WHERE app_id = ?),
      unlocked_achievements = (SELECT COUNT(*) FROM achievements WHERE app_id = ? AND unlocked = 1)
    WHERE app_id = ?
  `)

  const runTransaction = db.transaction(() => {
    for (const item of items) {
      upsertStmt.run({
        id: item.id,
        appId,
        apiName: item.apiName,
        displayName: item.displayName,
        description: item.description,
        iconUrl: item.iconUrl ?? null,
        rarity: item.rarity ?? null,
        tier: item.tier,
        unlocked: item.unlocked ? 1 : 0,
        unlockedAt: item.unlockedAt,
        // Se já estava desbloqueada na primeira leitura, marca notified = 1
        notified: item.unlocked ? 1 : 0
      })
    }
    updateGameCounts.run(appId, appId, appId)
  })

  runTransaction()
}

export function getKnownUnlockedIds(appId: number): Set<string> {
  const db = getDatabase()
  const rows = db
    .prepare('SELECT id FROM achievements WHERE app_id = ? AND (unlocked = 1 OR notified = 1)')
    .all(appId) as Array<{ id: string }>

  return new Set(rows.map((r) => r.id))
}

export function markAchievementUnlocked(
  appId: number,
  id: string,
  unlockedAt: number,
  notified = true
): void {
  const db = getDatabase()

  const runTransaction = db.transaction(() => {
    db.prepare(
      `
      UPDATE achievements
      SET unlocked = 1,
          unlocked_at = COALESCE(unlocked_at, ?),
          notified = ?
      WHERE id = ?
    `
    ).run(unlockedAt, notified ? 1 : 0, id)

    db.prepare(
      `
      UPDATE games
      SET unlocked_achievements = (SELECT COUNT(*) FROM achievements WHERE app_id = ? AND unlocked = 1)
      WHERE app_id = ?
    `
    ).run(appId, appId)
  })

  runTransaction()
}

export function getRecentUnlockedAchievements(limit = 20): AchievementRecord[] {
  const db = getDatabase()
  const rows = db
    .prepare(
      `
      SELECT id, app_id, api_name, display_name, description, icon_url,
             rarity, tier, unlocked, unlocked_at, notified
      FROM achievements
      WHERE unlocked = 1
      ORDER BY unlocked_at DESC
      LIMIT ?
    `
    )
    .all(limit) as Array<{
    id: string
    app_id: number
    api_name: string
    display_name: string
    description: string | null
    icon_url: string | null
    rarity: number | null
    tier: TrophyTier
    unlocked: number
    unlocked_at: number | null
    notified: number
  }>

  return rows.map((row) => ({
    id: row.id,
    appId: row.app_id,
    apiName: row.api_name,
    displayName: row.display_name,
    description: row.description ?? '',
    iconUrl: row.icon_url,
    rarity: row.rarity,
    tier: row.tier,
    unlocked: row.unlocked === 1,
    unlockedAt: row.unlocked_at,
    notified: row.notified === 1
  }))
}

export interface AchievementWithGame extends AchievementRecord {
  gameName: string
}

export function getAllAchievements(filters?: {
  appId?: number
  tier?: TrophyTier
  unlockedOnly?: boolean
}): AchievementWithGame[] {
  const db = getDatabase()
  const conditions: string[] = []
  const params: Array<string | number> = []

  if (filters?.appId) {
    conditions.push('a.app_id = ?')
    params.push(filters.appId)
  }

  if (filters?.tier) {
    conditions.push('a.tier = ?')
    params.push(filters.tier)
  }

  if (filters?.unlockedOnly !== undefined) {
    conditions.push('a.unlocked = ?')
    params.push(filters.unlockedOnly ? 1 : 0)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const rows = db
    .prepare(
      `
      SELECT
        a.id, a.app_id, a.api_name, a.display_name, a.description, a.icon_url,
        a.rarity, a.tier, a.unlocked, a.unlocked_at, a.notified,
        g.name AS game_name
      FROM achievements a
      INNER JOIN games g ON g.app_id = a.app_id
      ${whereClause}
      ORDER BY a.unlocked DESC, COALESCE(a.unlocked_at, 0) DESC, a.rarity ASC, a.display_name ASC
    `
    )
    .all(...params) as Array<{
    id: string
    app_id: number
    api_name: string
    display_name: string
    description: string | null
    icon_url: string | null
    rarity: number | null
    tier: TrophyTier
    unlocked: number
    unlocked_at: number | null
    notified: number
    game_name: string
  }>

  return rows.map((row) => ({
    id: row.id,
    appId: row.app_id,
    apiName: row.api_name,
    displayName: row.display_name,
    description: row.description ?? '',
    iconUrl: row.icon_url,
    rarity: row.rarity,
    tier: row.tier,
    unlocked: row.unlocked === 1,
    unlockedAt: row.unlocked_at,
    notified: row.notified === 1,
    gameName: row.game_name
  }))
}
