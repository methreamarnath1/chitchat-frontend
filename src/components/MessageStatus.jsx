import { TickIcon } from './Icons.jsx'

const LABELS = { sent: 'Sent', delivered: 'Delivered', read: 'Read' }

export default function MessageStatus({ status, onRetry }) {
  if (status === 'failed') {
    return (
      <span className="failed">
        Not sent <button type="button" className="link" onClick={onRetry}>Retry</button>
      </span>
    )
  }
  if (status === 'pending') return <span>Sending…</span>
  return (
    <span className={`ticks ${status}`} role="img" aria-label={LABELS[status]} title={LABELS[status]}>
      <TickIcon double={status !== 'sent'} />
    </span>
  )
}
