import { BrowserWindow, screen } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import type { TrophyNotificationPayload } from '../../shared/ipc'

let overlayWindow: BrowserWindow | null = null

const OVERLAY_WIDTH = 560
const OVERLAY_HEIGHT = 130
const MARGIN = 12

function getOverlayPosition(): { x: number; y: number } {
  const display = screen.getPrimaryDisplay()
  const { x, y, width } = display.workArea
  return {
    x: x + width - OVERLAY_WIDTH - MARGIN,
    y: y + MARGIN
  }
}

export function createOverlayWindow(): BrowserWindow {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    return overlayWindow
  }

  const pos = getOverlayPosition()

  overlayWindow = new BrowserWindow({
    title: 'TrophyPulse Overlay',
    width: OVERLAY_WIDTH,
    height: OVERLAY_HEIGHT,
    x: pos.x,
    y: pos.y,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    show: false,
    alwaysOnTop: true,
    hasShadow: false,
    type: 'toolbar',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false
    }
  })

  // Sem { forward: true } para garantir click-through total no Linux/XWayland
  overlayWindow.setIgnoreMouseEvents(true)
  overlayWindow.setAlwaysOnTop(true, 'screen-saver')

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    overlayWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#/overlay`)
  } else {
    overlayWindow.loadFile(join(__dirname, '../renderer/index.html'), { hash: '/overlay' })
  }

  overlayWindow.on('closed', () => {
    overlayWindow = null
  })

  return overlayWindow
}

export function showOverlayNotification(payload: TrophyNotificationPayload): void {
  const win = createOverlayWindow()
  const pos = getOverlayPosition()
  win.setPosition(pos.x, pos.y)

  if (!win.isVisible()) {
    win.showInactive()
  }

  const send = (): void => {
    if (!win.isDestroyed()) {
      win.webContents.send('overlay:notify', payload)
    }
  }

  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', send)
  } else {
    send()
  }
}

export function hideOverlayWindow(): void {
  if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
    overlayWindow.hide()
  }
}
