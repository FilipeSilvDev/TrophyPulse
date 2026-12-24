import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'

export function detectRunningSteamAppId(): number | null {
  if (process.platform !== 'linux') return null

  try {
    const entries = readdirSync('/proc')
    for (const entry of entries) {
      if (!/^\d+$/.test(entry)) continue

      try {
        const environ = readFileSync(join('/proc', entry, 'environ'), 'utf-8')
        const match = environ.match(/(?:^|\0)SteamAppId=(\d+)(?:\0|$)/)
        if (match) {
          const appId = Number(match[1])
          if (appId > 0) return appId
        }
      } catch {
        // Ignora processos sem permissão de leitura ou que fecharam no meio do scan
      }
    }
  } catch {
    return null
  }

  return null
}
