import { SOCKET_URL } from '../api/client.js'

export const assetUrl = (path) =>
  !path ? '' : /^https?:\/\//i.test(path) ? path : `${SOCKET_URL}${path}`

/** Profile and group pictures are public static files. */
export const imageUrl = (path) => assetUrl(path)

/** Attachments need the token in the query: <img> and <a> cannot send headers. */
export const mediaUrl = (media, token) =>
  media?.url ? `${assetUrl(media.url)}?token=${encodeURIComponent(token || '')}` : ''

export const preview = (message) => {
  if (!message) return 'No messages yet'
  return ({
    image: '📷 Photo',
    gif: 'GIF',
    audio: '🎤 Voice message',
    video: '🎥 Video',
    file: '📄 File',
  }[message.messageType] ?? message.content ?? '')
}

/** crypto.randomUUID only exists on https and localhost. */
export const newClientId = () =>
  crypto.randomUUID?.() ??
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
    (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16),
  )
