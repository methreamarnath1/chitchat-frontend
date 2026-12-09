import { Link, useMatch } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import { useChat } from '../hooks/useChat.js'
import ConversationItem from './ConversationItem.jsx'
import EmptyState from './EmptyState.jsx'
import Skeleton from './Skeleton.jsx'

/** Arrow keys, Home and End move between rows. Tab and Enter work as usual. */
function moveFocus(event) {
  const links = [...event.currentTarget.querySelectorAll('a')]
  const index = links.indexOf(document.activeElement)
  const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: links.length - 1 }[event.key]
  if (target === undefined) return
  event.preventDefault()
  links[Math.max(0, Math.min(links.length - 1, target))]?.focus()
}

export default function ConversationList({ filter, search }) {
  const { user } = useAuth()
  const { conversations, contacts, retryConversations, loadContacts } = useChat()
  const activeId = useMatch('/chats/:conversationId')?.params.conversationId

  if (conversations.status === 'loading') return <Skeleton />
  if (conversations.status === 'error') {
    return <EmptyState title="Could not load chats" text={conversations.error} onRetry={retryConversations} />
  }
  if (conversations.items.length === 0) {
    return (
      <EmptyState title="No chats yet" text="Start a conversation to see it here.">
        <Link className="btn" to="/new">Start a chat</Link>
      </EmptyState>
    )
  }
  if (filter === 'contacts' && contacts.status === 'error') {
    return <EmptyState title="Could not load contacts" text={contacts.error} onRetry={loadContacts} />
  }
  if (filter === 'contacts' && contacts.status !== 'ready') return <Skeleton />

  const contactIds = new Set(contacts.items.map((c) => c.user.id))
  const term = search.trim().toLowerCase()
  const visible = conversations.items.filter(
    (c) =>
      (filter !== 'contacts' || (c.type === 'private' && contactIds.has(c.otherUser?.id))) &&
      c.name.toLowerCase().includes(term),
  )

  if (visible.length === 0) {
    return <EmptyState title="Nothing here" text={term ? 'No chats match your search.' : 'No chats with your contacts yet.'} />
  }

  return (
    <ul className="conversations" onKeyDown={moveFocus}>
      {visible.map((conversation) => (
        <ConversationItem
          key={conversation.id}
          conversation={conversation}
          userId={user.id}
          active={conversation.id === activeId}
        />
      ))}
    </ul>
  )
}
