import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

import { TrophyNotificationPayload, TrophyPulseAPI } from '../shared/ipc'

// Custom APIs for renderer
const api: TrophyPulseAPI = {
  getAppStatus: () => ipcRenderer.invoke('app:get-status'),
  getSetting: (key) => ipcRenderer.invoke('settings:get', key),
  setSetting: (key, value) => ipcRenderer.invoke('settings:set', key, value),
  scanSteam: () => ipcRenderer.invoke('steam:scan'),
  getGames: () => ipcRenderer.invoke('games:list'),
  getActiveAppId: () => ipcRenderer.invoke('tracker:active-game'),
  triggerTestNotification: (tier) => ipcRenderer.invoke('overlay:test', tier),
  onOverlayNotify: (callback: (payload: TrophyNotificationPayload) => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      payload: TrophyNotificationPayload
    ): void => {
      callback(payload)
    }
    ipcRenderer.on('overlay:notify', handler)
    return () => ipcRenderer.removeListener('overlay:notify', handler)
  },
  getRecentAchievements: (limit = 10) => ipcRenderer.invoke('achievements:recent', limit),
  getAllAchievements: (filters) => ipcRenderer.invoke('achievements:all', filters),
  testDiscordWebhook: (url: string) => ipcRenderer.invoke('discord:test', url),
  onDiscordCardRender: (cb: (payload: TrophyNotificationPayload) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: TrophyNotificationPayload): void =>
      cb(payload)
    ipcRenderer.on('discord-card:render', listener)
    return () => ipcRenderer.removeListener('discord-card:ready', listener)
  },
  notifyDiscordCardReady: () => ipcRenderer.send('discord-card:ready'),
  quitApp: () => ipcRenderer.invoke('app:quit')
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    // contextBridge.exposeInMainWorld('electron', electronAPI)
    // contextBridge.exposeInMainWorld('api', api)
    contextBridge.exposeInMainWorld('trophypulse', api)
  } catch (error) {
    console.error(error)

    // @ts-ignore (define in dts)
    window.trophypulse = api
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
