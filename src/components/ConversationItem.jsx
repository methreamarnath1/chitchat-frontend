import { Link } from 'react-router-dom'
import { formatListTime } from '../utils/format.js'
import Avatar from './Avatar.jsx'
import { preview as previewMessage } from '../utils/media.js'

function preview(conversation, userId) {
  const last = conversation.lastMessage
  if (!last) return 'No messages yet'
  if (last.deleted) return 'This message was deleted'
  const body = previewMessage(last)
  if (last.senderId === userId) return `You: ${body}`
  if (conversation.type !== 'group') return body
  const sender = conversation.participants.find((p) => p.id === last.senderId)
  return sender ? `${sender.name.split(' ')[0]}: ${body}` : body
}

export default function ConversationItem({ conversation, userId, active }) {
  const { id, name, image, type, otherUser, unreadCount, lastMessageAt } = conversation

  return (
    <li>
      <Link to={`/chats/${id}`} className={`conversation ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
        <Avatar name={name} image={image} group={type === 'group'} online={type === 'private' && otherUser?.online} />
        <span className="conversation-text">
          <span className="conversation-top">
            <strong>{name}</strong>
            <time dateTime={lastMessageAt || undefined}>{formatListTime(lastMessageAt)}</time>
          </span>
          <span className="conversation-bottom">
            <span className="preview">{preview(conversation, userId)}</span>
            {unreadCount > 0 && (
              <span className="pill" aria-label={`${unreadCount} unread`}>{unreadCount > 99 ? '99+' : unreadCount}</span>
            )}
          </span>
        </span>
      </Link>
    </li>
  )
}
