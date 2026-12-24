import { showOverlayNotification, hideOverlayWindow } from '../overlay/overlayWindow'
import type { TrophyNotificationPayload } from '../../shared/ipc'

class NotificationQueue {
  private queue: TrophyNotificationPayload[] = []
  private isShowing = false

  enqueue(notification: TrophyNotificationPayload): void {
    this.queue.push(notification)
    if (!this.isShowing) {
      this.processNext()
    }
  }

  private processNext(): void {
    const next = this.queue.shift()
    if (!next) {
      this.isShowing = false
      hideOverlayWindow()
      return
    }

    this.isShowing = true
    const duration = next.durationMs ?? 4500

    showOverlayNotification(next)

    // Aguarda a duração do toast + 600ms para a animação de saída antes do próximo
    setTimeout(() => {
      this.processNext()
    }, duration + 600)
  }
}

export const notificationQueue = new NotificationQueue()
