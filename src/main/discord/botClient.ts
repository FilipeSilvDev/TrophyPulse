import { getSetting, setSetting } from '../database/settingsRepo'
import { scanSteam } from '../steam/steamFinder'
import type { BotLinkResult, BotLinkStatus } from '../../shared/ipc'
import { getAllAchievements } from '../database/achievementsRepo'
import type { BotSyncResult, BotSyncStatus } from '../../shared/ipc'

const DEFAULT_BOT_API_URL = 'http://localhost:3333'
const DAILY_SYNC_LIMIT = 4

function getTodayKey(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getBotSyncStatus(): BotSyncStatus {
  const today = getTodayKey()
  const savedDate = getSetting('bot_sync_date')
  const savedCount = Number(getSetting('bot_sync_count') ?? '0')

  const used = savedDate === today && Number.isFinite(savedCount) ? savedCount : 0
  return {
    limit: DAILY_SYNC_LIMIT,
    used,
    remaining: Math.max(0, DAILY_SYNC_LIMIT - used),
    date: today
  }
}

function incrementBotSyncCount(): BotSyncStatus {
  const current = getBotSyncStatus()
  const nextUsed = current.used + 1
  setSetting('bot_sync_date', current.date)
  setSetting('bot_sync_count', String(nextUsed))

  return {
    limit: DAILY_SYNC_LIMIT,
    used: nextUsed,
    remaining: Math.max(0, DAILY_SYNC_LIMIT - nextUsed),
    date: current.date
  }
}

export function getBotApiUrl(): string {
  return (getSetting('bot_api_url') ?? DEFAULT_BOT_API_URL).replace(/\/+$/, '')
}

export function getBotLinkStatus(): BotLinkStatus {
  const token = getSetting('bot_api_token')
  return {
    linked: Boolean(token),
    discordId: getSetting('bot_discord_id') ?? null,
    steamId64: getSetting('bot_steam_id64') ?? null,
    apiUrl: getBotApiUrl()
  }
}

export async function linkBotWithCode(
  rawCode: string,
  customApiUrl?: string
): Promise<BotLinkResult> {
  const code = rawCode.trim().toUpperCase()
  if (!/^TP-[A-F0-9]{6}$/.test(code)) {
    return { ok: false, error: 'Código inválido. Use o formato TP-XXXXXX gerado pelo /vincular.' }
  }

  const steamInfo = scanSteam()
  const steamId64 = steamInfo.user?.steamId64
  if (!steamInfo.found || !steamId64) {
    return { ok: false, error: 'Não foi possível detectar sua conta Steam neste computador.' }
  }

  const baseUrl = (customApiUrl?.trim() || getBotApiUrl()).replace(/\/+$/, '')

  try {
    const res = await fetch(`${baseUrl}/api/link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, steamId64 })
    })

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean
      apiToken?: string
      discordId?: string
      error?: string
    }

    if (!res.ok || !data.apiToken) {
      return {
        ok: false,
        error: data.error || `Falha ao vincular (HTTP ${res.status}).`
      }
    }

    setSetting('bot_api_url', baseUrl)
    setSetting('bot_api_token', data.apiToken)
    setSetting('bot_steam_id64', steamId64)
    if (data.discordId) {
      setSetting('bot_discord_id', data.discordId)
      await syncExistingAchievementsToBot()
    }

    return {
      ok: true,
      discordId: data.discordId,
      steamId64
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { ok: false, error: `Erro de conexão com o bot: ${msg}` }
  }
}

export function unlinkBotAccount(): void {
  setSetting('bot_api_token', '')
  setSetting('bot_discord_id', '')
  setSetting('bot_steam_id64', '')
}

export async function syncExistingAchievementsToBot(
  isManual = true
): Promise<BotSyncResult> {
  const token = getSetting('bot_api_token')
  const syncStatus = getBotSyncStatus()

  if (!token) {
    return { ok: false, error: 'Conta não vinculada ao bot.', status: syncStatus }
  }

  if (isManual && syncStatus.remaining <= 0) {
    return {
      ok: false,
      error: `Limite diário atingido (${DAILY_SYNC_LIMIT}/${DAILY_SYNC_LIMIT}). Tente novamente amanhã.`,
      status: syncStatus
    }
  }

  const baseUrl = getBotApiUrl()
  const unlocked = getAllAchievements({ unlockedOnly: true })

  if (unlocked.length === 0) {
    return { ok: true, synced: 0, total: 0, status: syncStatus }
  }

  try {
    const res = await fetch(`${baseUrl}/api/achievements/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        achievements: unlocked.map((ach) => ({
          appId: ach.appId,
          apiName: ach.apiName,
          gameName: ach.gameName,
          title: ach.displayName,
          tier: ach.tier,
          rarity: ach.rarity,
          unlockedAt: ach.unlockedAt
        }))
      })
    })

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean
      synced?: number
      total?: number
      totalPoints?: number
      error?: string
    }

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || `Falha ao sincronizar (HTTP ${res.status}).`,
        status: syncStatus
      }
    }

    const updatedStatus = isManual ? incrementBotSyncCount() : syncStatus

    return {
      ok: true,
      synced: data.synced,
      total: data.total,
      totalPoints: data.totalPoints,
      status: updatedStatus
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { ok: false, error: `Erro de conexão com o bot: ${msg}`, status: syncStatus }
  }
}
