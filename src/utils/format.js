const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long' })
const shortFormat = new Intl.DateTimeFormat(undefined, { day: '2-digit', month: '2-digit', year: '2-digit' })
const longFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })

/** Whole calendar days between the date and today, in local time. */
function daysAgo(date) {
  const start = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  return Math.round((start(new Date()) - start(date)) / 86400000)
}

export const formatTime = (iso) => timeFormat.format(new Date(iso))

export const dayKey = (iso) => new Date(iso).toDateString()

export function formatDateSeparator(iso) {
  const date = new Date(iso)
  const days = daysAgo(date)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return longFormat.format(date)
}

export function formatListTime(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  const days = daysAgo(date)
  if (days <= 0) return timeFormat.format(date)
  if (days === 1) return 'Yesterday'
  if (days < 7) return weekdayFormat.format(date)
  return shortFormat.format(date)
}

/** Empty string when the user hides last seen. */
export function lastSeenText(user, onlineLabel = 'online') {
  if (!user) return ''
  if (user.online) return onlineLabel
  if (!user.lastSeen) return ''
  const date = new Date(user.lastSeen)
  const days = daysAgo(date)
  if (days <= 0) return `last seen at ${timeFormat.format(date)}`
  if (days === 1) return `last seen yesterday at ${timeFormat.format(date)}`
  return `last seen ${shortFormat.format(date)}`
}

export const capitalise = (text) => (text ? text[0].toUpperCase() + text.slice(1) : '')

export function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  const minutes = Math.floor(total / 60)
  const remainder = total % 60
  return `${minutes}:${String(remainder).padStart(2, '0')}`
}
