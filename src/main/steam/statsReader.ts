import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { parseBinaryVdf, type BinaryVdfObject } from './binaryVdfParser'

const STEAM_ID64_BASE = 76561197960265728n

export function steamId64ToSteamId3(steamId64: string): string {
  return (BigInt(steamId64) - STEAM_ID64_BASE).toString()
}

export interface AchievementSchemaItem {
  statId: string
  bit: number
  apiName: string
  displayName: string
  description: string
  iconUrl?: string
}

export interface UnlockedAchievementState {
  key: string // `${statId}:${bit}`
  unlockedAt: number
}

function pickLocalizedText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'object' && value !== null) {
    const obj = value as BinaryVdfObject
    const preferred = obj.brazilian ?? obj.portuguese ?? obj.english ?? Object.values(obj)[0]
    return typeof preferred === 'string' ? preferred : ''
  }
  return ''
}

export function readGameSchema(steamPath: string, appId: number): AchievementSchemaItem[] {
  const schemaPath = join(steamPath, 'appcache', 'stats', `UserGameStatsSchema_${appId}.bin`)
  if (!existsSync(schemaPath)) return []

  const raw = readFileSync(schemaPath)
  const parsed = parseBinaryVdf(raw)

  const appRoot = parsed[String(appId)] as BinaryVdfObject | undefined
  const statsNode = appRoot?.stats as BinaryVdfObject | undefined
  if (!statsNode) return []

  const items: AchievementSchemaItem[] = []

  for (const [statId, statVal] of Object.entries(statsNode)) {
    if (typeof statVal !== 'object' || statVal === null) continue
    const statObj = statVal as BinaryVdfObject
    const bits = statObj.bits as BinaryVdfObject | undefined
    if (!bits) continue

    for (const [bitKey, bitVal] of Object.entries(bits)) {
      if (typeof bitVal !== 'object' || bitVal === null) continue
      const bitObj = bitVal as BinaryVdfObject
      const display = (bitObj.display ?? {}) as BinaryVdfObject
      const rawIcon = typeof display.icon === 'string' ? display.icon.trim() : ''
      const iconHash =
        rawIcon && !/\.(jpg|jpeg|png|gif|webp)$/i.test(rawIcon) ? `${rawIcon}.jpg` : rawIcon

      if (rawIcon) {
        console.log(`[statsReader] ${appId} | ${bitObj.name} | icon=${iconHash}`)
      }

      items.push({
        statId,
        bit: Number(bitKey),
        apiName: typeof bitObj.name === 'string' ? bitObj.name : `ACH_${statId}_${bitKey}`,
        displayName: pickLocalizedText(display.name) || String(bitObj.name ?? 'Conquista'),
        description: pickLocalizedText(display.desc),
        iconUrl: iconHash
          ? `https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/${appId}/${iconHash}`
          : undefined
      })
    }
  }

  return items
}

export function readUnlockedAchievements(
  steamPath: string,
  steamId3: string,
  appId: number
): Map<string, UnlockedAchievementState> {
  const statsPath = join(steamPath, 'appcache', 'stats', `UserGameStats_${steamId3}_${appId}.bin`)
  const result = new Map<string, UnlockedAchievementState>()
  if (!existsSync(statsPath)) return result

  const raw = readFileSync(statsPath)
  const parsed = parseBinaryVdf(raw)
  const cache = (parsed.cache ?? parsed) as BinaryVdfObject

  for (const [statId, entry] of Object.entries(cache)) {
    if (typeof entry !== 'object' || entry === null) continue
    const entryObj = entry as BinaryVdfObject

    // Bitmask de conquistas desbloqueadas + timestamps
    const dataVal = typeof entryObj.data === 'number' ? entryObj.data : 0
    const achievementTimes = entryObj.AchievementTimes as BinaryVdfObject | undefined

    if (achievementTimes) {
      for (const [bitKey, timeVal] of Object.entries(achievementTimes)) {
        const ts = Number(timeVal)
        if (ts > 0) {
          const key = `${statId}:${bitKey}`
          result.set(key, { key, unlockedAt: ts })
        }
      }
    } else if (dataVal !== 0) {
      for (let bit = 0; bit < 32; bit++) {
        if ((dataVal & (1 << bit)) !== 0) {
          const key = `${statId}:${bit}`
          result.set(key, { key, unlockedAt: Math.floor(Date.now() / 1000) })
        }
      }
    }
  }

  return result
}
