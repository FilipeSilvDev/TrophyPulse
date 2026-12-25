import type { TrophyNotificationPayload, TrophyTier } from '../../shared/ipc'
import { renderTrophyCardPng } from './cardRenderer'

const TIER_COLOR: Record<TrophyTier, number> = {
  bronze: 0xcd7f32,
  silver: 0xc0c0c0,
  gold: 0xffd700,
  rare: 0xa855f7,
  platinum: 0xe5e4e2
}

const TIER_LABELS: Record<TrophyTier, string> = {
  bronze: 'Bronze',
  silver: 'Prata',
  gold: 'Ouro',
  rare: 'Rara',
  platinum: 'Platina'
}

const TIER_RANK: Record<TrophyTier, number> = {
  bronze: 1,
  silver: 2,
  gold: 3,
  rare: 4,
  platinum: 5
}

export function shouldSendTier(
  tier: TrophyTier,
  minTier: TrophyTier,
  notifyPlatinum: boolean
): boolean {
  if (tier === 'platinum') return notifyPlatinum
  return TIER_RANK[tier] >= TIER_RANK[minTier]
}

export async function sendDiscordTrophyNotification(
  webhookUrl: string,
  payload: TrophyNotificationPayload
): Promise<{ ok: boolean; error?: string }> {
  const url = webhookUrl.trim()
  if (
    !url ||
    (!url.startsWith('https://discord.com/api/webhooks/') &&
      !url.startsWith('https://discordapp.com/api/webhooks/'))
  ) {
    return { ok: false, error: 'URL de Webhook do Discord inválida' }
  }

  try {
    const rarityText = typeof payload.rarity === 'number' ? ` • ${payload.rarity.toFixed(1)}%` : ''

    const embed = {
      title: payload.title,
      description: payload.description || payload.gameName,
      color: TIER_COLOR[payload.tier] ?? 0x38bdf8,
      author: {
        name: `${payload.gameName} — ${TIER_LABELS[payload.tier]}${rarityText}`
      },
      thumbnail: payload.iconUrl ? { url: payload.iconUrl } : undefined,
      image: { url: 'attachment://trophy.png' },
      footer: { text: 'TrophyPulse' },
      timestamp: new Date().toISOString()
    }

    const AVATAR_URL =
      'https://raw.githubusercontent.com/TrophyPulseApp/TrophyPulse/main/src/renderer/src/img/logo/trophypulse-icon-256.png'
    const formData = new FormData()
    formData.append(
      'payload_json',
      JSON.stringify({
        username: 'TrophyPulse',
        avatar_url: AVATAR_URL,
        embeds: [embed]
      })
    )

    const pngBuffer = await renderTrophyCardPng(payload)
    if (pngBuffer) {
      const blob = new Blob([new Uint8Array(pngBuffer)], { type: 'image/png' })
      formData.append('files[0]', blob, 'trophy.png')
    }

    const res = await fetch(url, {
      method: 'POST',
      body: formData
    })

    if (!res.ok) {
      const text = await res.text().catch(() => '')
      return { ok: false, error: `HTTP ${res.status}: ${text || res.statusText}` }
    }

    return { ok: true }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.warn('[discordWebhook] Erro ao enviar webhook:', msg)
    return { ok: false, error: msg }
  }
}
