import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import type { TrophyNotificationPayload, TrophyTier } from '../../../shared/ipc'

import trophyBronze from '../img/trophy-bronze.png'
import trophySilver from '../img/trophy-silver.png'
import trophyGold from '../img/trophy-gold.png'
import trophyPlatinumStatic from '../img/trophy-platinum.png'
import trophyPlatinumGif from '../img/trophy-platinum.gif'
import trophyRare from '../img/trophy-rare.png'

import soundRegular from '../audio/ps5-regular-trophy.m4a'
import soundPlatinum from '../audio/ps5-platinum-trophy.m4a'

const trophyIcons: Record<TrophyTier, string> = {
  bronze: trophyBronze,
  silver: trophySilver,
  gold: trophyGold,
  platinum: trophyPlatinumGif,
  rare: trophyRare
}

export function playTrophySound(tier: TrophyTier, volume = 0.7): void {
  const src = tier === 'platinum' ? soundPlatinum : soundRegular
  const audio = new Audio(src)
  audio.volume = volume
  audio.play().catch((err) => {
    console.warn('Não foi possível reproduzir o som do troféu:', err)
  })
}

interface PS5TrophyToastProps {
  notification: TrophyNotificationPayload
}

export function PS5TrophyToast({ notification }: PS5TrophyToastProps): React.JSX.Element {
  const isPlatinum = notification.tier === 'platinum'
  const trophyImg = trophyIcons[notification.tier] ?? trophyPlatinumStatic
  const [imgError, setImgError] = useState(false)

  useEffect(() => {
    setImgError(false)
  }, [notification.id, notification.iconUrl])

  const hasValidIcon = Boolean(notification.iconUrl && !imgError)
  const badgeIcon = hasValidIcon ? notification.iconUrl : trophyImg

  return (
    <motion.div
      key={notification.id}
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 30 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      style={{
        position: 'fixed',
        top: 28,
        right: 28,
        width: 520,
        height: 82,
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '0 24px 0 18px',
        borderRadius: 16,
        background: 'rgba(38, 39, 42, 0.9)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        boxShadow: '0 4px 18px rgba(0, 0, 0, 0.22)',
        border: '1px solid rgba(255, 255, 255, 0.04)',
        color: '#f2f2f2',
        fontFamily:
          '"Noto Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden'
      }}
    >
      {/* Brilho sutil apenas para Platina */}
      {isPlatinum && (
        <motion.div
          initial={{ x: '-120%' }}
          animate={{ x: '220%' }}
          transition={{ duration: 1.2, ease: 'easeInOut', delay: 0.2 }}
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(110deg, transparent 30%, rgba(255,255,255,0.12) 50%, transparent 70%)',
            pointerEvents: 'none'
          }}
        />
      )}

      {/* Ícone quadrado da conquista à esquerda */}
      <img
        src={badgeIcon}
        alt={notification.title}
        onError={() => setImgError(true)}
        style={{
          width: 48,
          height: 48,
          borderRadius: 5,
          objectFit: hasValidIcon ? 'cover' : 'contain',
          flexShrink: 0
        }}
      />

      {/* Bloco de texto à direita */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          minWidth: 0,
          flex: 1,
          gap: 1
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            minWidth: 0
          }}
        >
          <img
            src={trophyImg}
            alt={notification.tier}
            style={{
              width: 22,
              height: 22,
              objectFit: 'contain',
              flexShrink: 0
            }}
          />
          <span
            style={{
              fontSize: 22,
              fontWeight: 300,
              letterSpacing: '-0.01em',
              lineHeight: 1.15,
              color: 'rgba(255, 255, 255, 0.92)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {notification.title}
          </span>
        </div>

        <div
          style={{
            fontSize: 17,
            fontWeight: 300,
            lineHeight: 1.2,
            color: 'rgba(255, 255, 255, 0.45)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}
        >
          {notification.description}
        </div>
      </div>
    </motion.div>
  )
}
