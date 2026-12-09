import { useEffect, useRef, useState } from 'react'
import { createSocket } from '../socket/socket.js'

/**
 * Owns the single socket of a logged-in session.
 * `epoch` increases on every connect so callers can resync after a reconnect.
 */
export function useSocket(token, handlers, onUnauthorized) {
  const socketRef = useRef(null)
  const handlersRef = useRef(handlers)
  const unauthorizedRef = useRef(onUnauthorized)
  const [connection, setConnection] = useState({ connected: false, epoch: 0 })

  useEffect(() => {
    handlersRef.current = handlers
    unauthorizedRef.current = onUnauthorized
  })

  useEffect(() => {
    const socket = createSocket(token)
    socketRef.current = socket
    let retryTimer

    socket.on('connect', () => setConnection((c) => ({ connected: true, epoch: c.epoch + 1 })))
    socket.on('disconnect', (reason) => {
      setConnection((c) => ({ ...c, connected: false }))
      // Socket.IO does not retry when the server closes the link. Reconnecting
      // either restores it or returns UNAUTHORIZED for a revoked token.
      if (reason === 'io server disconnect') retryTimer = setTimeout(() => socket.connect(), 1000)
    })
    socket.on('connect_error', (error) => {
      if (error.message === 'UNAUTHORIZED') {
        socket.disconnect()
        unauthorizedRef.current()
      }
    })
    socket.onAny((event, payload) => handlersRef.current[event]?.(payload))

    // Deferred so React StrictMode's mount/unmount pass never opens a half socket.
    const connectTimer = setTimeout(() => socket.connect(), 0)

    return () => {
      clearTimeout(connectTimer)
      clearTimeout(retryTimer)
      socket.offAny()
      socket.removeAllListeners()
      socket.disconnect()
      socketRef.current = null
    }
  }, [token])

  return { socketRef, ...connection }
}
