import { existsSync, readFileSync, readdirSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import { parseVdf, type VdfObject } from './vdfParser'
import type { SteamInfo, SteamGame, SteamUser } from '../../shared/ipc'

function getCandidateSteamPaths(): string[] {
  const home = homedir()

  if (process.platform === 'linux') {
    return [
      join(home, '.local', 'share', 'Steam'),
      join(home, '.steam', 'steam'),
      join(home, '.steam', 'root'),
      join(home, '.var', 'app', 'com.valvesoftware.Steam', '.local', 'share', 'Steam')
    ]
  }

  if (process.platform === 'win32') {
    return ['C:\\Program Files (x86)\\Steam', 'C:\\Program Files\\Steam']
  }

  return []
}

export function findSteamPath(): string | null {
  for (const candidate of getCandidateSteamPaths()) {
    const configPath = join(candidate, 'steamapps', 'libraryfolders.vdf')
    if (existsSync(candidate) && existsSync(configPath)) {
      return candidate
    }
  }
  return null
}

function readCurrentUser(steamPath: string): SteamUser | null {
  const loginUsersPath = join(steamPath, 'config', 'loginusers.vdf')
  if (!existsSync(loginUsersPath)) return null

  const content = readFileSync(loginUsersPath, 'utf-8')
  const parsed = parseVdf(content)
  const users = parsed.users as VdfObject | undefined
  if (!users) return null

  let fallbackUser: SteamUser | null = null

  for (const [steamId64, data] of Object.entries(users)) {
    if (typeof data !== 'object' || data === null) continue
    const user: SteamUser = {
      steamId64,
      accountName: String(data.AccountName ?? ''),
      personaName: String(data.PersonaName ?? data.AccountName ?? ''),
      mostRecent: data.MostRecent === '1'
    }
    if (user.mostRecent) return user
    if (!fallbackUser) fallbackUser = user
  }

  return fallbackUser
}

function readLibraryPaths(steamPath: string): string[] {
  const libraryFile = join(steamPath, 'steamapps', 'libraryfolders.vdf')
  if (!existsSync(libraryFile)) return [steamPath]

  const content = readFileSync(libraryFile, 'utf-8')
  const parsed = parseVdf(content)
  const folders = parsed.libraryfolders as VdfObject | undefined
  if (!folders) return [steamPath]

  const paths = new Set<string>([steamPath])

  for (const entry of Object.values(folders)) {
    if (typeof entry === 'object' && entry !== null && typeof entry.path === 'string') {
      paths.add(entry.path)
    }
  }

  return Array.from(paths)
}

function readInstalledGames(libraryPaths: string[]): SteamGame[] {
  const gamesMap = new Map<number, SteamGame>()

  for (const libPath of libraryPaths) {
    const steamappsDir = join(libPath, 'steamapps')
    if (!existsSync(steamappsDir)) continue

    const files = readdirSync(steamappsDir)
    for (const file of files) {
      if (!file.startsWith('appmanifest_') || !file.endsWith('.acf')) continue

      try {
        const content = readFileSync(join(steamappsDir, file), 'utf-8')
        const parsed = parseVdf(content)
        const appState = parsed.AppState as VdfObject | undefined
        if (!appState) continue

        const appId = Number(appState.appid)
        const name = String(appState.name ?? `App ${appId}`)
        if (!appId || Number.isNaN(appId)) continue

        // Ignora runtimes/redistributables comuns se desejar filtrar depois
        gamesMap.set(appId, {
          appId,
          name,
          installDir: String(appState.installdir ?? ''),
          libraryPath: libPath,
          lastUpdated: Number(appState.LastUpdated ?? 0)
        })
      } catch {
        // Ignora manifests corrompidos ou sendo gravados no momento
      }
    }
  }

  return Array.from(gamesMap.values()).sort((a, b) => a.name.localeCompare(b.name))
}

export function scanSteam(): SteamInfo {
  const steamPath = findSteamPath()
  if (!steamPath) {
    return {
      found: false,
      steamPath: null,
      user: null,
      libraryPaths: [],
      games: []
    }
  }

  const user = readCurrentUser(steamPath)
  const libraryPaths = readLibraryPaths(steamPath)
  const games = readInstalledGames(libraryPaths)

  return {
    found: true,
    steamPath,
    user,
    libraryPaths,
    games
  }
}
