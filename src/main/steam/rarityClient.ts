import type { TrophyTier } from '../../shared/ipc'

const rarityCache = new Map<number, Map<string, number>>()

export async function fetchGlobalRarities(appId: number): Promise<Map<string, number>> {
  const cached = rarityCache.get(appId)
  if (cached) return cached

  const map = new Map<string, number>()

  try {
    const url = `https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${appId}`
    const res = await fetch(url)
    if (!res.ok) return map

    const json = (await res.json()) as {
      achievementpercentages?: {
        achievements?: Array<{ name: string; percent: number }>
      }
    }

    for (const item of json.achievementpercentages?.achievements ?? []) {
      map.set(item.name, Number(item.percent))
    }

    rarityCache.set(appId, map)
  } catch {
    // Sem internet ou jogo sem stats globais: usa fallback padrão
  }

  return map
}

export function classifyTierByRarity(percent?: number): TrophyTier {
  if (percent === undefined || Number.isNaN(percent)) return 'bronze'
  if (percent < 5) return 'rare'
  if (percent < 15) return 'gold'
  if (percent <= 40) return 'silver'
  return 'bronze'
}
