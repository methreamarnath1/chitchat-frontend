import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { emptyThread } from '../context/chatReducer.js'
import { useAuth } from '../hooks/useAuth.js'
import { useChat } from '../hooks/useChat.js'
import { useToast } from '../hooks/useToast.js'
import ChatHeader from './ChatHeader.jsx'
import Composer from './Composer.jsx'
import EmptyState from './EmptyState.jsx'
import MessageList from './MessageList.jsx'
import Skeleton from './Skeleton.jsx'

/** Changes each time the window regains focus or becomes visible. */
function useFocusSignal() {
  const [signal, setSignal] = useState(0)
  useEffect(() => {
    const bump = () => setSignal((n) => n + 1)
    window.addEventListener('focus', bump)
    document.addEventListener('visibilitychange', bump)
    return () => {
      window.removeEventListener('focus', bump)
      document.removeEventListener('visibilitychange', bump)
    }
  }, [])
  return signal
}

export default function ChatWindow({ conversationId }) {
  const { user } = useAuth()
  const chat = useChat()
  const { emit, loadMessages, setActive, markRead, refreshConversation, connected, epoch } = chat
  const toast = useToast()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const focus = useFocusSignal()
  const marked = useRef({ epoch: -1, incomingId: null })

  const conversation = chat.conversations.items.find((c) => c.id === conversationId)
  const thread = chat.messages[conversationId] || emptyThread
  const removed = Boolean(chat.removed[conversationId])
  const listReady = chat.conversations.status !== 'loading'
  const missing = listReady && !conversation && !removed

  // Open, and open again after every reconnect: join the room and fetch the latest.
  useEffect(() => {
    if (removed) return undefined
    setActive(conversationId)
    emit('join_conversation', { conversationId }, (res) => {
      if (!res.ok) toast.error(res.error.message)
    })
    loadMessages(conversationId)
    return () => {
      setActive(null)
      emit('leave_conversation', { conversationId })
    }
  }, [conversationId, epoch, removed, setActive, emit, loadMessages, toast])

  useEffect(() => {
    if (missing) refreshConversation(conversationId).catch((e) => setError(e.message))
  }, [missing, conversationId, attempt, refreshConversation])

  useEffect(() => {
    if (!removed) return
    toast.info('This conversation is no longer available')
    navigate('/chats', { replace: true })
  }, [removed, navigate, toast])

  const stored = thread.items.filter((m) => m.status !== 'pending' && m.status !== 'failed')
  const latestId = stored.at(-1)?.id
  const incomingId = stored.findLast((m) => m.sender.id !== user.id)?.id
  const unread = conversation?.unreadCount || 0

  // Read receipts: once on open, then for new messages only while focused.
  useEffect(() => {
    if (!connected || thread.status !== 'ready' || !latestId) return
    const opening = marked.current.epoch !== epoch
    const hasNews = marked.current.incomingId !== incomingId || unread > 0
    const focused = document.visibilityState === 'visible' && document.hasFocus()
    if (!opening && !(hasNews && focused)) return
    marked.current = { epoch, incomingId }
    markRead(conversationId, latestId)
  }, [connected, epoch, thread.status, latestId, incomingId, unread, focus, conversationId, markRead])

  if (!conversation) {
    if (error) {
      return (
        <EmptyState title="Could not open chat" text={error} onRetry={() => { setError(''); setAttempt((n) => n + 1) }}>
          <button className="btn btn-quiet" onClick={() => navigate('/chats')}>Back to chats</button>
        </EmptyState>
      )
    }
    return <Skeleton />
  }

  const typingUsers = Object.keys(chat.typing[conversationId] || {})
    .map((id) => conversation.participants.find((p) => p.id === id))
    .filter(Boolean)

  return (
    <section className="chat" aria-label={`Chat with ${conversation.name}`}>
      <ChatHeader conversation={conversation} />
      <MessageList conversation={conversation} thread={thread} typingUsers={typingUsers} />
      <Composer conversationId={conversationId} />
    </section>
  )
}
