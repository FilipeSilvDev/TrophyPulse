import { useEffect, useState } from 'react'
import { Volume2, VolumeX, Bell, Database, Info, Check } from 'lucide-react'
import type { AppStatus } from '../../../shared/ipc'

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

  useEffect(() => {
    loadTrophySettings().then(setSettings)
    window.trophypulse.getAppStatus().then(setStatus)
  }, [])

  const updateSettings = async (patch: Partial<TrophySettings>): Promise<void> => {
    const next = { ...settings, ...patch }
    setSettings(next)
    await window.trophypulse.setSetting('trophy_settings', JSON.stringify(next))
    setSaved(true)
    setTimeout(() => setSaved(false), 1800)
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
            <div style={styles.infoValue}>v{status?.version ?? '1.0.0'}</div>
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
