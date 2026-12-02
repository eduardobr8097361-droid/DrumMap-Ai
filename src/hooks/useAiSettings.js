import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'drummap-ai-settings-v1'
const EMPTY = { geminiKey: '', replicateToken: '' }

export function useAiSettings() {
  const [settings, setSettings] = useState(() => {
    try {
      return { ...EMPTY, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }
    } catch {
      return EMPTY
    }
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  }, [settings])

  const update = useCallback((patch) => setSettings((current) => ({ ...current, ...patch })), [])
  const clear = useCallback(() => setSettings(EMPTY), [])
  return { settings, update, clear }
}
