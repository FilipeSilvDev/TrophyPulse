import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Home, Trophy, Palette, Settings, Power } from 'lucide-react'
import { PS5TrophyToast, playTrophySound } from './components/PS5TrophyToast'
import type { TrophyNotificationPayload } from '../../shared/ipc'

import { HomePage } from './pages/HomePage'
import { SettingsPage, loadTrophySettings } from './pages/SettingsPage'
import { AchievementsPage } from './pages/AchievementsPage'

import logoHorizontal from './img/logo/trophypulse-horizontal-light.svg'

type NavPage = 'home' | 'achievements' | 'studio' | 'settings'

function OverlayView(): React.JSX.Element {
  const [current, setCurrent] = useState<TrophyNotificationPayload | null>(null)

  useEffect(() => {
    const unsubscribe = window.trophypulse.onOverlayNotify(async (payload) => {
      const prefs = await loadTrophySettings()
      setCurrent(payload)

      if (prefs.soundEnabled) {
        playTrophySound(payload.tier, prefs.soundVolume)
      }

      const baseDuration = prefs.durationMs ?? payload.durationMs ?? 4500
      const duration =
        payload.tier === 'platinum' ? baseDuration + prefs.platinumExtraMs : baseDuration

      setTimeout(() => {
        setCurrent((prev) => (prev?.id === payload.id ? null : prev))
      }, duration)
    })

    return unsubscribe
  }, [])

  return (
    <div className="overlay-shell">
      <AnimatePresence>{current && <PS5TrophyToast notification={current} />}</AnimatePresence>
    </div>
  )
}

function DiscordCardView(): React.JSX.Element {
  const [payload, setPayload] = useState<TrophyNotificationPayload | null>(null)

  useEffect(() => {
    const unsubscribe = window.trophypulse.onDiscordCardRender((data) => {
      setPayload(data)
      requestAnimationFrame(() => {
        setTimeout(() => {
          window.trophypulse.notifyDiscordCardReady()
        }, 150)
      })
    })
    return unsubscribe
  }, [])

  if (!payload) return <div style={{ background: 'transparent' }} />

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'transparent'
      }}
    >
      <PS5TrophyToast notification={payload} />
    </div>
  )
}

function App(): React.JSX.Element {
  const [isOverlay] = useState(() => {
    const hash = window.location.hash.toLowerCase()
    return hash === '#/overlay' || hash === '#overlay' || hash.includes('overlay')
  })
  const [isDiscordCard] = useState(() => window.location.hash === '#/discord-card')
  const [page, setPage] = useState<NavPage>('home')

  // Returns condicionais sempre DEPOIS de todos os hooks
  if (isOverlay) {
    return <OverlayView />
  }

  if (isDiscordCard) {
    return <DiscordCardView />
  }

  const navItems: Array<{ id: NavPage; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Início', icon: <Home size={17} /> },
    { id: 'achievements', label: 'Conquistas', icon: <Trophy size={17} /> },
    { id: 'studio', label: 'Notification Studio', icon: <Palette size={17} /> },
    { id: 'settings', label: 'Configurações', icon: <Settings size={17} /> }
  ]

  return (
    <div
      className="app-shell"
      style={{
        display: 'flex',
        width: '100vw',
        height: '100vh',
        background: '#111216',
        color: '#f4f4f5',
        overflow: 'hidden'
      }}
    >
      {/* Sidebar */}
      <aside
        style={{
          width: 236,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          padding: '20px 14px',
          background: 'rgba(20, 21, 26, 0.95)',
          borderRight: '1px solid rgba(255, 255, 255, 0.06)'
        }}
      >
        <div style={{ padding: '4px 8px 22px 8px' }}>
          <img
            src={logoHorizontal}
            alt="TrophyPulse"
            style={{ width: '100%', maxWidth: 180, height: 'auto', display: 'block' }}
          />
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {navItems.map((item) => {
            const active = page === item.id
            return (
              <button
                key={item.id}
                onClick={() => setPage(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: 'none',
                  background: active ? 'rgba(255, 255, 255, 0.09)' : 'transparent',
                  color: active ? '#ffffff' : 'rgba(228, 228, 231, 0.58)',
                  fontSize: 13.5,
                  fontWeight: active ? 500 : 400,
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <button
          onClick={() => window.trophypulse.quitApp()}
          style={{
            marginTop: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 12px',
            borderRadius: 10,
            border: '1px solid rgba(239, 68, 68, 0.2)',
            background: 'rgba(239, 68, 68, 0.08)',
            color: '#f87171',
            fontSize: 13.5,
            fontWeight: 500,
            cursor: 'pointer',
            textAlign: 'left'
          }}
        >
          <Power size={17} />
          <span>Fechar aplicativo</span>
        </button>
      </aside>

      {/* Conteúdo principal */}
      <main style={{ flex: 1, overflowY: 'auto' }}>
        {page === 'home' && <HomePage />}
        {page === 'achievements' && <AchievementsPage />}
        {page === 'studio' && (
          <div style={{ padding: 32, color: 'rgba(228,228,231,0.55)' }}>
            Notification Studio (posição, tamanho, volume e temas) — em breve.
          </div>
        )}
        {page === 'settings' && <SettingsPage />}
      </main>
    </div>
  )
}

export default App
