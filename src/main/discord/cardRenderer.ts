import { BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import type { TrophyNotificationPayload } from '../../shared/ipc'

const CARD_WIDTH = 460
const CARD_HEIGHT = 110

let renderWindow: BrowserWindow | null = null

function getOrCreateRenderWindow(): BrowserWindow {
  if (renderWindow && !renderWindow.isDestroyed()) {
    return renderWindow
  }

  renderWindow = new BrowserWindow({
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false
    }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    renderWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#/discord-card`)
  } else {
    renderWindow.loadFile(join(__dirname, '../renderer/index.html'), {
      hash: 'discord-card'
    })
  }

  renderWindow.on('close', () => {
    renderWindow = null
  })

  return renderWindow
}

export async function renderTrophyCardPng(
  payload: TrophyNotificationPayload
): Promise<Buffer | null> {
  try {
    const win = getOrCreateRenderWindow()

    if (win.webContents.isLoading()) {
      await new Promise<void>((resolve) => {
        win.webContents.once('did-finish-load', () => resolve())
      })
    }

    // Envia a conquista e aguarda o sinal de que o card + imagem carregaram
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(() => {
        ipcMain.removeListener('discord-card:ready', onReady)
        resolve()
      }, 2500)

      const onReady = (): void => {
        clearTimeout(timeout)
        resolve()
      }

      ipcMain.once('discord-card:ready', onReady)
      win.webContents.send('discord-card:render', payload)
    })

    // Respito para o compositor pintar o frame pintar o frame final
    await new Promise((r) => setTimeout(r, 120))

    const image = await win.webContents.capturePage()
    return image.toPNG()
  } catch (err) {
    console.warn('[cardRenderer] Falha ao gerar imagem do card:', err)
    return null
  }
}
