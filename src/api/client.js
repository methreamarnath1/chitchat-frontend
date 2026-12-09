const configuredApiUrl = import.meta.env.VITE_API_URL
const configuredSocketUrl = import.meta.env.VITE_SOCKET_URL

export const API_URL = (
  import.meta.env.DEV ? '/api' : configuredApiUrl || '/api'
).replace(/\/$/, '')
export const SOCKET_URL = (
  import.meta.env.DEV ? window.location.origin : configuredSocketUrl || window.location.origin
).replace(/\/$/, '')

const TOKEN_KEY = 'chitchat.token'
let token = localStorage.getItem(TOKEN_KEY)
let onUnauthorized = null

export const tokenStore = {
  key: TOKEN_KEY,
  get: () => token,
  set(value) {
    token = value
    if (value) localStorage.setItem(TOKEN_KEY, value)
    else localStorage.removeItem(TOKEN_KEY)
  },
  // Another tab changed the stored token: follow it without writing it back.
  sync(value) {
    token = value
  },
}

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors || []
  }
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  const sentToken = token
  const isForm = body instanceof FormData
  const headers = {}
  if (body && !isForm) headers['Content-Type'] = 'application/json'
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`

  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      signal,
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    const message = error.name === 'TimeoutError' ? 'The server took too long to respond' : 'Cannot reach the server'
    throw new ApiError(message, 0)
  }

  const json = await response.json().catch(() => null)

  if (!response.ok || !json?.success) {
    // Only a rejected session logs the user out. A 401 from login has no token.
    if (response.status === 401 && sentToken && sentToken === token) onUnauthorized?.()
    const fallback = response.status === 429 ? 'Too many requests. Slow down.' : 'Something went wrong'
    throw new ApiError(json?.message || fallback, response.status, json?.errors)
  }

  return json.data
}

/** Turns the server's errors array into { field: message }. */
export function fieldErrors(error) {
  const result = {}
  for (const item of error?.errors || []) {
    const key = item.field || 'form'
    result[key] = result[key] ? `${result[key]}. ${item.message}` : item.message
  }
  return result
}
