import { useEffect, useState } from 'react'
import { searchUsers } from '../api/endpoints.js'
import { useDebounce } from './useDebounce.js'

/** Debounced user search. Needs at least 2 characters. */
export function usePeople(text) {
  const q = useDebounce(text.trim(), 300)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ key: '', users: [], error: null })
  const active = q.length >= 2
  const key = `${q}#${attempt}`

  useEffect(() => {
    if (!active) return undefined
    const controller = new AbortController()
    searchUsers(q, controller.signal)
      .then((data) => setResult({ key, users: data.users, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setResult({ key, users: [], error })
      })
    return () => controller.abort()
  }, [q, key, active])

  const current = result.key === key
  return {
    active: text.trim().length >= 2,
    loading: text.trim().length >= 2 && (!current || q !== text.trim()),
    users: current ? result.users : [],
    error: current ? result.error : null,
    retry: () => setAttempt((n) => n + 1),
  }
}
