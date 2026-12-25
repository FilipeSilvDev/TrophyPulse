import { app, shell, BrowserWindow, ipcMain, Tray, nativeImage, Menu } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

import { initDatabase, getDatabase, closeDatabase } from './database'
import type { AppStatus, TrophyTier, AchievementFilters } from '../shared/ipc'
import { scanSteam } from './steam/steamFinder'
import { getStoredGames, upsertGames } from './database/gamesRepo'
import { detectRunningSteamAppId } from './tracker/activeGame'
import { notificationQueue } from './tracker/notificationQueue'
import { achievementWatcher } from './tracker/achievementWatcher'
import { getRecentUnlockedAchievements, getAllAchievements } from './database/achievementsRepo'
import { sendDiscordTrophyNotification } from './discord/discordWebhook'
import {
  getBotLinkStatus,
  getBotSyncStatus,
  linkBotWithCode,
  syncExistingAchievementsToBot,
  unlinkBotAccount
} from './discord/botClient'

const mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false

function registerIpcHandlers(): void {
  ipcMain.handle('steam:scan', () => {
    const info = scanSteam()
    if (info.found && info.games.length > 0) {
      upsertGames(info.games)
    }
    return info
  })

  ipcMain.handle('games:list', () => {
    return getStoredGames()
  })

  ipcMain.handle('tracker:active-game', () => {
    return detectRunningSteamAppId()
  })

  ipcMain.handle('achievements:recent', (_event, limit = 10) => {
    return getRecentUnlockedAchievements(limit)
  })

  ipcMain.handle('achievements:all', (_event, filters?: AchievementFilters) => {
    return getAllAchievements(filters)
  })

  // Discord Link:
  ipcMain.handle('discord:test', async (_event, url: string) => {
    return sendDiscordTrophyNotification(url, {
      id: `test-${Date.now()}`,
      appId: 0,
      gameName: 'TrophyPulse',
      title: 'Teste de Webhook',
      description: 'Conexão com o Discord funcionando perfeitamente.',
      tier: 'gold',
      rarity: 12.4,
      durationMs: 4500
    })
  })

  ipcMain.handle('bot:status', () => {
    return getBotLinkStatus()
  })

  ipcMain.handle('bot:link', async (_event, code: string, apiUrl?: string) => {
    return linkBotWithCode(code, apiUrl)
  })

  ipcMain.handle('bot:unlink', () => {
    unlinkBotAccount()
  })

  ipcMain.handle('bot:sync-status', () => {
    return getBotSyncStatus()
  })

  ipcMain.handle('bot:sync-achievements', async () => {
    return syncExistingAchievementsToBot(true)
  })

  // Aplicativo Config:
  ipcMain.handle('app:get-status', (): AppStatus => {
    const isWayland =
      process.env.XDG_SESSION_TYPE === 'wayland' || Boolean(process.env.WAYLAND_DISPLAY)

    return {
      platform: process.platform,
      isWayland,
      dbPath: join(app.getPath('userData'), 'trophypulse.db'),
      version: app.getVersion()
    }
  })

  ipcMain.handle('overlay:test', (_event, tier: TrophyTier = 'gold') => {
    notificationQueue.enqueue({
      id: `test-${Date.now()}`,
      appId: 1174180,
      gameName: 'Red Dead Redemption 2',
      title: 'Lenda do Oeste',
      description: 'Desbloqueou uma conquista de teste no TrophyPulse!',
      tier,
      rarity: tier === 'platinum' ? 0.1 : tier === 'gold' ? 4.2 : tier === 'silver' ? 18.5 : 45.0,
      durationMs: 4500
    })
  })

  ipcMain.handle('settings:get', (_event, key: string): string | null => {
    const db = getDatabase()
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      { value: string } | undefined
    return row ? row.value : null
  })

  ipcMain.handle('settings:set', (_event, key: string, value: string): void => {
    const db = getDatabase()
    db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ).run(key, value)
  })

  ipcMain.handle('app:quit', () => {
    isQuitting = true
    app.quit()
  })
}

function createTray(): void {
  if (tray) return

  // Usa o ícone PNG que já está na pasta de logos do projeto
  const iconPath = join(__dirname, '../../src/renderer/src/img/logo/trophypulse-icon-256.png')
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 22, height: 22 })

  tray = new Tray(icon)
  tray.setToolTip('TrophyPulse — Monitorando conquistas')

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Abrir TrophyPulse',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.show()
          mainWindow.focus()
        } else {
          createWindow()
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Sair / Fechar aplicativo',
      click: () => {
        isQuitting = true
        app.quit()
      }
    }
  ])

  tray.setContextMenu(contextMenu)

  // Clicar no ícone do tray restaura/mostra a janela
  tray.on('click', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isVisible()) {
        mainWindow.focus()
      } else {
        mainWindow.show()
      }
    } else {
      createWindow()
    }
  })
}

function createWindow(): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })
}

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('ozone-platform', 'x11')
  app.commandLine.appendSwitch('ozone-platform-hint', 'x11')
  app.commandLine.appendSwitch('enable-transparent-visuals')
  app.commandLine.appendSwitch('disable-gpu-sandbox')
  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.on('before-quit', () => {
  isQuitting = true
})

app.whenReady().then(() => {
  initDatabase()
  registerIpcHandlers()
  achievementWatcher.start()

  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  createWindow()
  createTray()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })

  app.on('will-quit', () => {
    achievementWatcher.stop()
    closeDatabase()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
