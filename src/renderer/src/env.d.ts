/// <reference types="vite/client" />

import type { TrophyPulseAPI } from '../../shared/ipc'

declare global {
  interface Window {
    trophypulse: TrophyPulseAPI
  }
}

declare module '*.m4a' {
  const src: string
  export default src
}

declare module '*.gif' {
  const src: string
  export default src
}

export {}
