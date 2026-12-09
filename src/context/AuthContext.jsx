import { useCallback, useEffect, useMemo, useState } from 'react'
import * as api from '../api/endpoints.js'
import { setUnauthorizedHandler, tokenStore } from '../api/client.js'
import { AuthContext } from '../hooks/useAuth.js'
import { useToast } from '../hooks/useToast.js'
import { applyTheme } from '../utils/theme.js'

export default function AuthProvider({ children }) {
  const toast = useToast()
  const [token, setToken] = useState(tokenStore.get)
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const clearSession = useCallback(() => {
    tokenStore.set(null)
    setToken(null)
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(clearSession)
    return () => setUnauthorizedHandler(null)
  }, [clearSession])

  // Restore the session on start. A 401 is handled by the API client.
  const needsUser = Boolean(token) && !user
  useEffect(() => {
    if (!needsUser) return undefined
    let cancelled = false
    api.getMe()
      .then((data) => {
        if (cancelled) return
        setUser(data.user)
        applyTheme(data.user.preferences?.theme || 'system')
      })
      .catch((e) => !cancelled && e.status !== 401 && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [needsUser, token, attempt])

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== tokenStore.key) return
      tokenStore.sync(event.newValue)
      setUser(null)
      setToken(event.newValue)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const login = useCallback(async (credentials) => {
    const data = await api.login(credentials)
    tokenStore.set(data.token)
    setUser(data.user)
    applyTheme(data.user.preferences?.theme || 'system')
    setToken(data.token)
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch (e) {
      if (e.status !== 401) toast.error(e.message)
    } finally {
      clearSession()
    }
  }, [clearSession, toast])

  const retry = useCallback(() => {
    setError('')
    setAttempt((n) => n + 1)
  }, [])

  const value = useMemo(
    () => ({
      token,
      user,
      setUser,
      login,
      logout,
      expire: clearSession,
      retry,
      error,
      loading: Boolean(token) && !user,
    }),
    [token, user, login, logout, clearSession, retry, error],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
