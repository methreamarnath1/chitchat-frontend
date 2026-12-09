import { Fragment, useState } from 'react'
import { useAuth } from '../hooks/useAuth.js'
import { useAutoScroll } from '../hooks/useAutoScroll.js'
import { useChat } from '../hooks/useChat.js'
import { dayKey } from '../utils/format.js'
import DateSeparator from './DateSeparator.jsx'
import EmptyState from './EmptyState.jsx'
import MessageBubble from './MessageBubble.jsx'
import Modal from './Modal.jsx'
import Skeleton from './Skeleton.jsx'
import TypingIndicator from './TypingIndicator.jsx'

const sameGroup = (a, b) => a && b && a.sender.id === b.sender.id && dayKey(a.createdAt) === dayKey(b.createdAt)

export default function MessageList({ conversation, thread, typingUsers }) {
  const { user } = useAuth()
  const { loadOlder, loadMessages, retry, cancelSend, uploadProgress } = useChat()
  const [zoomed, setZoomed] = useState(null)
  const { items, status, hasMore, loadingOlder, error } = thread

  const keyOf = (m) => m?.clientMessageId || m?.id || ''
  const last = items.at(-1)
  const { ref, onScroll, stickIfNearBottom } = useAutoScroll({
    firstKey: keyOf(items[0]),
    lastKey: keyOf(last),
    lastIsMine: last?.sender.id === user.id,
    extra: `${typingUsers.length}:${status}`,
  })

  const handleScroll = () => {
    onScroll()
    if (ref.current.scrollTop < 80 && hasMore) loadOlder(conversation.id)
  }

  const lastMine = items.findLast((m) => m.sender.id === user.id)

  let body
  if (status === 'error' && items.length === 0) {
    body = <EmptyState title="Could not load messages" text={error} onRetry={() => loadMessages(conversation.id)} />
  } else if (status === 'loading' && items.length === 0) {
    body = <Skeleton />
  } else if (items.length === 0) {
    body = <EmptyState title="No messages yet" text="Say hello." />
  } else {
    body = items.map((message, index) => {
      const previous = items[index - 1]
      const next = items[index + 1]
      return (
        <Fragment key={keyOf(message)}>
          {(!previous || dayKey(previous.createdAt) !== dayKey(message.createdAt)) && (
            <DateSeparator date={message.createdAt} />
          )}
          <MessageBubble
            message={message}
            mine={message.sender.id === user.id}
            isGroup={conversation.type === 'group'}
            first={!sameGroup(previous, message)}
            last={!sameGroup(message, next)}
            showStatus={message === lastMine}
            onRetry={() => retry(message)}
            uploadProgress={uploadProgress[message.clientMessageId]}
            onCancel={() => cancelSend(message)}
            onZoom={setZoomed}
            onMediaLoad={stickIfNearBottom}
          />
        </Fragment>
      )
    })
  }

  return (
    <>
      <div className="messages" ref={ref} onScroll={handleScroll} role="log" aria-label="Messages" tabIndex={0}>
        <div className="messages-inner">
          {hasMore && (
            <button className="link older" onClick={() => loadOlder(conversation.id)} disabled={loadingOlder}>
              {loadingOlder ? 'Loading…' : 'Load older messages'}
            </button>
          )}
          {body}
          {typingUsers.length > 0 && <TypingIndicator users={typingUsers} />}
        </div>
      </div>
      {zoomed && (
        <Modal title={zoomed.name} onClose={() => setZoomed(null)} wide>
          <img className="zoomed" src={zoomed.src} alt={zoomed.name} referrerPolicy="no-referrer" />
          <div className="modal-actions">
            <button className="btn" onClick={() => setZoomed(null)}>Close</button>
          </div>
        </Modal>
      )}
    </>
  )
}
