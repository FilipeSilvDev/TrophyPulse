import { getDatabase } from './index'
import type { SteamGame } from '../../shared/ipc'

export function upsertGames(games: SteamGame[]): void {
  const db = getDatabase()
  const stmt = db.prepare(`
    INSERT INTO games (app_id, name, last_played)
    VALUES (@appId, @name, @lastUpdated)
    ON CONFLICT(app_id) DO UPDATE SET
      name = excluded.name,
      last_played = MAX(COALESCE(games.last_played, 0), excluded.last_played)
  `)

  const insertMany = db.transaction((items: SteamGame[]) => {
    for (const game of items) {
      stmt.run({
        appId: game.appId,
        name: game.name,
        lastUpdated: game.lastUpdated
      })
    }
  })

  insertMany(games)
}

export interface StoredGame {
  appId: number
  name: string
  iconUrl: string | null
  lastPlayed: number | null
  totalAchievements: number
  unlockedAchievements: number
}

export function getStoredGames(): StoredGame[] {
  const db = getDatabase()
  const rows = db
    .prepare(
      `SELECT app_id, name, icon_url, last_played, total_achievements, unlocked_achievements
       FROM games
       ORDER BY name ASC`
    )
    .all() as Array<{
    app_id: number
    name: string
    icon_url: string | null
    last_played: number | null
    total_achievements: number
    unlocked_achievements: number
  }>

  return rows.map((row) => ({
    appId: row.app_id,
    name: row.name,
    iconUrl: row.icon_url,
    lastPlayed: row.last_played,
    totalAchievements: row.total_achievements,
    unlockedAchievements: row.unlocked_achievements
  }))
}
