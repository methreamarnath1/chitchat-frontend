import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useChat } from '../hooks/useChat.js'
import { formatListTime } from '../utils/format.js'
import EmptyState from './EmptyState.jsx'
import { BellIcon } from './Icons.jsx'
import Skeleton from './Skeleton.jsx'

export default function NotificationsMenu() {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const trigger = useRef(null)
  const navigate = useNavigate()
  const { notifications, loadNotifications, retryNotifications, readNotification, readAllNotifications } = useChat()
  const { status, items, unreadCount, error } = notifications

  useEffect(() => {
    if (!open) return undefined
    loadNotifications()
    const outside = (event) => !root.current.contains(event.target) && setOpen(false)
    const escape = (event) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      trigger.current.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open, loadNotifications])

  const select = (notification) => {
    setOpen(false)
    if (!notification.isRead) readNotification(notification.id)
    navigate(`/chats/${notification.conversationId}`)
  }

  let body
  if (status === 'loading') body = <Skeleton rows={3} />
  else if (status === 'error') body = <EmptyState title="Could not load notifications" text={error} onRetry={retryNotifications} />
  else if (items.length === 0) body = <EmptyState title="No notifications" text="New messages show up here." />
  else {
    body = (
      <ul>
        {items.map((n) => (
          <li key={n.id}>
            <button type="button" className={n.isRead ? '' : 'unread'} onClick={() => select(n)}>
              <span>{n.content}</span>
              <time dateTime={n.createdAt}>{formatListTime(n.createdAt)}</time>
              {!n.isRead && <span className="visually-hidden">Unread</span>}
            </button>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="notifications" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="icon-btn accent"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
      >
        <BellIcon />
        {unreadCount > 0 && <span className="pill badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && (
        <div className="dropdown">
          <div className="section-title">
            <h2>Notifications{unreadCount > 0 && ` (${unreadCount})`}</h2>
            <button type="button" className="link" disabled={unreadCount === 0} onClick={readAllNotifications}>Mark all as read</button>
          </div>
          {body}
        </div>
      )}
    </div>
  )
}
