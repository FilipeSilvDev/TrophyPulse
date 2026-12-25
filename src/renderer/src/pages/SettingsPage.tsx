import { useEffect, useState } from 'react'
import {
  Volume2,
  VolumeX,
  Bell,
  Database,
  Info,
  Check,
  Send,
  Eye,
  EyeOff,
  MessageSquare
} from 'lucide-react'
import type { AppStatus, TrophyTier } from '../../../shared/ipc'

export interface TrophySettings {
  soundEnabled: boolean
  soundVolume: number // 0 a 1
  durationMs: number
  platinumExtraMs: number
}

export const DEFAULT_SETTINGS: TrophySettings = {
  soundEnabled: true,
  soundVolume: 0.7,
  durationMs: 4500,
  platinumExtraMs: 2000
}

export async function loadTrophySettings(): Promise<TrophySettings> {
  try {
    const raw = await window.trophypulse.getSetting('trophy_settings')
    if (!raw) return DEFAULT_SETTINGS
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function SettingsPage(): React.JSX.Element {
  const [settings, setSettings] = useState<TrophySettings>(DEFAULT_SETTINGS)
  const [status, setStatus] = useState<AppStatus | null>(null)
  const [saved, setSaved] = useState(false)

  // Estados do Discord Webhook
  const [discordEnabled, setDiscordEnabled] = useState(false)
  const [discordUrl, setDiscordUrl] = useState('')
  const [discordMinTier, setDiscordMinTier] = useState<TrophyTier>('bronze')
  const [discordNotifyPlatinum, setDiscordNotifyPlatinum] = useState(true)
  const [showWebhookUrl, setShowWebhookUrl] = useState(false)
  const [testingWebhook, setTestingWebhook] = useState(false)
  const [webhookStatus, setWebhookStatus] = useState<{ ok: boolean; msg: string } | null>(null)

  useEffect(() => {
    loadTrophySettings().then(setSettings)
    window.trophypulse.getAppStatus().then(setStatus)

    Promise.all([
      window.trophypulse.getSetting('discord_webhook_enabled'),
      window.trophypulse.getSetting('discord_webhook_url'),
      window.trophypulse.getSetting('discord_min_tier'),
      window.trophypulse.getSetting('discord_notify_platinum')
    ]).then(([enabled, url, minTier, notifyPlat]) => {
      setDiscordEnabled(enabled === '1')
      setDiscordUrl(url ?? '')
      setDiscordMinTier((minTier as TrophyTier) || 'bronze')
      setDiscordNotifyPlatinum(notifyPlat !== '0')
    })
  }, [])

  const showSavedFeedback = (): void => {
    setSaved(true)
    setTimeout(() => setSaved(false), 1800)
  }

  const updateSettings = async (patch: Partial<TrophySettings>): Promise<void> => {
    const next = { ...settings, ...patch }
    setSettings(next)
    await window.trophypulse.setSetting('trophy_settings', JSON.stringify(next))
    showSavedFeedback()
  }

  const updateDiscordSetting = async (key: string, value: string): Promise<void> => {
    await window.trophypulse.setSetting(key, value)
    showSavedFeedback()
  }

  const handleTestWebhook = async (): Promise<void> => {
    if (!discordUrl.trim()) {
      setWebhookStatus({ ok: false, msg: 'Cole a URL do Webhook do Discord antes de testar.' })
      return
    }

    setTestingWebhook(true)
    setWebhookStatus(null)

    try {
      const res = await window.trophypulse.testDiscordWebhook(discordUrl.trim())
      if (res.ok) {
        setWebhookStatus({ ok: true, msg: 'Mensagem de teste enviada para o Discord!' })
      } else {
        setWebhookStatus({ ok: false, msg: res.error || 'Falha ao enviar para o Discord.' })
      }
    } catch (err) {
      setWebhookStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Erro ao testar webhook.'
      })
    } finally {
      setTestingWebhook(false)
    }
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Configurações</h1>
          <p style={styles.subtitle}>Preferências globais salvas localmente no SQLite.</p>
        </div>

        {saved && (
          <span style={styles.savedBadge}>
            <Check size={14} /> Salvo
          </span>
        )}
      </header>

      {/* Discord Webhook */}
      <section style={styles.card}>
        <div style={styles.cardHeader}>
          <MessageSquare size={18} color="#5865F2" />
          <h2 style={styles.cardTitle}>Discord Webhook</h2>
        </div>

        <label style={styles.row}>
          <div>
            <div style={styles.label}>Enviar conquistas para o Discord</div>
            <div style={styles.hint}>
              Dispara um embed com a imagem do card estilo PS5 no canal configurado.
            </div>
          </div>
          <input
            type="checkbox"
            checked={discordEnabled}
            onChange={(e) => {
              const checked = e.target.checked
              setDiscordEnabled(checked)
              void updateDiscordSetting('discord_webhook_enabled', checked ? '1' : '0')
            }}
            style={styles.checkbox}
          />
        </label>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={styles.label}>URL do Webhook</div>
          <div style={styles.urlRow}>
            <input
              type={showWebhookUrl ? 'text' : 'password'}
              placeholder="https://discord.com/api/webhooks/..."
              value={discordUrl}
              onChange={(e) => {
                const value = e.target.value
                setDiscordUrl(value)
                void updateDiscordSetting('discord_webhook_url', value.trim())
              }}
              style={styles.input}
            />
            <button
              type="button"
              onClick={() => setShowWebhookUrl((prev) => !prev)}
              style={styles.iconButton}
              title={showWebhookUrl ? 'Ocultar URL' : 'Mostrar URL'}
            >
              {showWebhookUrl ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div style={styles.row}>
          <div>
            <div style={styles.label}>Raridade mínima</div>
            <div style={styles.hint}>
              Evita spam enviando apenas troféus a partir deste nível.
            </div>
          </div>
          <select
            value={discordMinTier}
            onChange={(e) => {
              const value = e.target.value as TrophyTier
              setDiscordMinTier(value)
              void updateDiscordSetting('discord_min_tier', value)
            }}
            style={styles.select}
          >
            <option value="bronze">Bronze (todas)</option>
            <option value="silver">Prata ou superior</option>
            <option value="gold">Ouro ou superior</option>
            <option value="rare">Apenas Raras</option>
          </select>
        </div>

        <label style={styles.row}>
          <div>
            <div style={styles.label}>Notificar Platina (100%)</div>
            <div style={styles.hint}>
              Envia uma notificação especial ao completar 100% de um jogo.
            </div>
          </div>
          <input
            type="checkbox"
            checked={discordNotifyPlatinum}
            onChange={(e) => {
              const checked = e.target.checked
              setDiscordNotifyPlatinum(checked)
              void updateDiscordSetting('discord_notify_platinum', checked ? '1' : '0')
            }}
            style={styles.checkbox}
          />
        </label>

        <div style={styles.row}>
          <div style={{ flex: 1 }}>
            {webhookStatus && (
              <span
                style={{
                  fontSize: 12.5,
                  color: webhookStatus.ok ? '#4ade80' : '#f87171'
                }}
              >
                {webhookStatus.msg}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleTestWebhook}
            disabled={testingWebhook || !discordUrl.trim()}
            style={{
              ...styles.secondaryButton,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              opacity: testingWebhook || !discordUrl.trim() ? 0.6 : 1
            }}
          >
            <Send size={14} />
            {testingWebhook ? 'Enviando...' : 'Testar Webhook'}
          </button>
        </div>
      </section>

      {/* Áudio */}
      <section style={styles.card}>
        <div style={styles.cardHeader}>
          {settings.soundEnabled ? (
            <Volume2 size={18} color="#38bdf8" />
          ) : (
            <VolumeX size={18} color="#71717a" />
          )}
          <h2 style={styles.cardTitle}>Áudio das Notificações</h2>
        </div>

        <label style={styles.row}>
          <div>
            <div style={styles.label}>Ativar efeitos sonoros</div>
            <div style={styles.hint}>Toca o som estilo PS5 ao desbloquear uma conquista.</div>
          </div>
          <input
            type="checkbox"
            checked={settings.soundEnabled}
            onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
            style={styles.checkbox}
          />
        </label>

        <div style={styles.row}>
          <div style={{ flex: 1 }}>
            <div style={styles.label}>
              Volume ({Math.round(settings.soundVolume * 100)}%)
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              disabled={!settings.soundEnabled}
              value={settings.soundVolume}
              onChange={(e) => updateSettings({ soundVolume: Number(e.target.value) })}
              style={{ width: '100%', maxWidth: 320, marginTop: 8 }}
            />
          </div>
          <button
            onClick={() => window.trophypulse.triggerTestNotification('gold')}
            style={styles.secondaryButton}
          >
            Testar som
          </button>
        </div>
      </section>

      {/* Notificações */}
      <section style={styles.card}>
        <div style={styles.cardHeader}>
          <Bell size={18} color="#facc15" />
          <h2 style={styles.cardTitle}>Tempo de Exibição</h2>
        </div>

        <div style={styles.row}>
          <div style={{ flex: 1 }}>
            <div style={styles.label}>
              Duração padrão ({(settings.durationMs / 1000).toFixed(1)}s)
            </div>
            <div style={styles.hint}>Tempo que o card permanece visível na tela.</div>
            <input
              type="range"
              min={2500}
              max={10000}
              step={500}
              value={settings.durationMs}
              onChange={(e) => updateSettings({ durationMs: Number(e.target.value) })}
              style={{ width: '100%', maxWidth: 320, marginTop: 8 }}
            />
          </div>
        </div>
      </section>

      {/* Sistema & Sobre */}
      <section style={styles.card}>
        <div style={styles.cardHeader}>
          <Database size={18} color="#4ade80" />
          <h2 style={styles.cardTitle}>Dados e Sistema</h2>
        </div>

        <div style={styles.infoGrid}>
          <div>
            <div style={styles.hint}>Versão</div>
            <div style={styles.infoValue}>v{status?.version ?? '1.2.0'}</div>
          </div>
          <div>
            <div style={styles.hint}>Plataforma</div>
            <div style={styles.infoValue}>
              {status ? `${status.platform} (${status.isWayland ? 'Wayland' : 'X11'})` : '—'}
            </div>
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <div style={styles.hint}>Banco SQLite</div>
            <code style={styles.code}>{status?.dbPath ?? '—'}</code>
          </div>
        </div>
      </section>

      <footer style={styles.footer}>
        <Info size={14} />
        <span>TrophyPulse — Rastreamento 100% local, sem necessidade de Steam Web API Key.</span>
      </footer>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
    maxWidth: 820,
    margin: '0 auto',
    padding: '28px 32px'
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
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
  savedBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 12px',
    borderRadius: 99,
    background: 'rgba(74, 222, 128, 0.14)',
    color: '#4ade80',
    fontSize: 12,
    fontWeight: 500
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    padding: '20px 22px',
    borderRadius: 14,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.07)'
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 10
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: 600,
    color: '#f4f4f5'
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16
  },
  urlRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  },
  input: {
    flex: 1,
    padding: '9px 12px',
    borderRadius: 10,
    border: '1px solid rgba(255, 255, 255, 0.12)',
    background: '#1c1d23',
    color: '#f4f4f5',
    fontSize: 13,
    outline: 'none'
  },
  select: {
    padding: '8px 12px',
    borderRadius: 10,
    border: '1px solid rgba(255, 255, 255, 0.12)',
    background: '#1c1d23',
    color: '#f4f4f5',
    fontSize: 13,
    cursor: 'pointer'
  },
  iconButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    borderRadius: 10,
    border: '1px solid rgba(255, 255, 255, 0.12)',
    background: 'rgba(255, 255, 255, 0.07)',
    color: '#f4f4f5',
    cursor: 'pointer',
    flexShrink: 0
  },
  label: {
    fontSize: 14,
    fontWeight: 500,
    color: '#f4f4f5'
  },
  hint: {
    fontSize: 12,
    color: 'rgba(228, 228, 231, 0.5)'
  },
  checkbox: {
    width: 18,
    height: 18,
    cursor: 'pointer'
  },
  secondaryButton: {
    padding: '8px 14px',
    borderRadius: 10,
    border: '1px solid rgba(255, 255, 255, 0.12)',
    background: 'rgba(255, 255, 255, 0.07)',
    color: '#f4f4f5',
    fontSize: 13,
    cursor: 'pointer',
    flexShrink: 0
  },
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: 14
  },
  infoValue: {
    fontSize: 14,
    fontWeight: 500,
    color: '#f4f4f5',
    marginTop: 2
  },
  code: {
    display: 'inline-block',
    marginTop: 4,
    fontSize: 12,
    wordBreak: 'break-all'
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 12,
    color: 'rgba(228, 228, 231, 0.45)',
    marginTop: 4
  }
}
