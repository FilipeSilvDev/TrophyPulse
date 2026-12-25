/* eslint-disable prettier/prettier */
export type TrophyTier = 'bronze' | 'silver' | 'gold' | 'platinum' | 'rare'

export interface TrophyNotificationPayload {
  id: string
  appId: number
  gameName: string
  title: string
  description: string
  tier: TrophyTier
  rarity?: number
  iconUrl?: string
  durationMs?: number
}

export interface RecentAchievement {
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

export interface AchievementWithGame extends RecentAchievement {
  gameName: string
}

export interface AchievementFilters {
  appId?: number
  tier?: TrophyTier
  unlockedOnly?: boolean
}

export interface AppStatus {
  platform: NodeJS.Platform
  isWayland: boolean
  dbPath: string
  version: string
}

export interface SteamUser {
  steamId64: string
  accountName: string
  personaName: string
  mostRecent: boolean
}

export interface SteamGame {
  appId: number
  name: string
  installDir: string
  libraryPath: string
  lastUpdated: number
}

export interface SteamInfo {
  found: boolean
  steamPath: string | null
  user: SteamUser | null
  libraryPaths: string[]
  games: SteamGame[]
}

export interface DiscordWebhookSettings {
  enabled: boolean
  url: string
  minTier: 'bronze' | 'silver' | 'gold' | 'rare' | 'platinum'
  notifyPlatinum: boolean
}

export interface BotLinkStatus {
  linked: boolean
  discordId: string | null
  steamId64: string | null
  apiUrl: string
}

export interface BotLinkResult {
  ok: boolean
  discordId?: string
  steamId64?: string
  error?: string
}

export interface BotSyncStatus {
  limit: number
  used: number
  remaining: number
  date: string
}

export interface BotSyncResult {
  ok: boolean
  synced?: number
  total?: number
  totalPoints?: number
  error?: string
  status?: BotSyncStatus
}

export interface TrophyPulseAPI {
  scanSteam: () => Promise<SteamInfo>
  getGames: () => Promise<Array<{
    appId: number
    name: string
    iconUrl: string | null
    lastPlayed: number | null
    totalAchievements: number
    unlockedAchievements: number
  }>>
  getActiveAppId: () => Promise<number | null>
  triggerTestNotification: (tier?: TrophyTier) => Promise<void>
  onOverlayNotify: (callback: (payload: TrophyNotificationPayload) => void) => () => void
  getRecentAchievements: (limit?: number) => Promise<RecentAchievement[]>
  getAllAchievements: (filters?: AchievementFilters) => Promise<AchievementWithGame[]>
  testDiscordWebhook: (url: string) => Promise<{ ok: boolean; error?: string }>
  onDiscordCardRender: (cb: (payload: TrophyNotificationPayload) => void) => () => void
  notifyDiscordCardReady: () => void

  // Discord Link
  getBotLinkStatus: () => Promise<BotLinkStatus>
  linkBotAccount: (code: string, apiUrl?: string) => Promise<BotLinkResult>
  unlinkBotAccount: () => Promise<void>
  getBotSyncStatus: () => Promise<BotSyncStatus>
  syncBotAchievements: () => Promise<BotSyncResult>

  // Aplicativo Config
  getAppStatus: () => Promise<AppStatus>
  getSetting: (key: string) => Promise<string | null>
  setSetting: (key: string, value: string) => Promise<void>
  quitApp: () => Promise<void>
}
