import { io } from 'socket.io-client'
import { SOCKET_URL } from '../api/client.js'

/** The caller connects it, so listeners are in place before the first event. */
export function createSocket(token) {
  return io(SOCKET_URL, {
    auth: { token },
    autoConnect: false,
    transports: ['websocket'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  })
}
