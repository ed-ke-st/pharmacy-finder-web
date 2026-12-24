import { useEffect, useState } from 'react'

interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>
}

export function useInstallPrompt() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)

  useEffect(() => {
    function offerInstall(event: Event) {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }

    function hideInstall() {
      setInstallPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', offerInstall)
    window.addEventListener('appinstalled', hideInstall)
    return () => {
      window.removeEventListener('beforeinstallprompt', offerInstall)
      window.removeEventListener('appinstalled', hideInstall)
    }
  }, [])

  if (!installPrompt) return null

  return () => {
    setInstallPrompt(null)
    void installPrompt.prompt().catch(() => undefined)
  }
}
