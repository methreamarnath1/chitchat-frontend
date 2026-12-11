import { Fragment, useState } from 'react'
import { useAuth } from '../hooks/useAuth.js'
import { useAutoScroll } from '../hooks/useAutoScroll.js'
import { useChat } from '../hooks/useChat.js'
import { useToast } from '../hooks/useToast.js'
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
  const { loadOlder, loadMessages, retry, cancelSend, uploadProgress, editMessage, deleteMessage } = useChat()
  const toast = useToast()
  const [zoomed, setZoomed] = useState(null)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [editText, setEditText] = useState('')
  const [saving, setSaving] = useState(false)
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
  const saveEdit = async (event) => {
    event.preventDefault()
    setSaving(true)
    const success = await editMessage(editing.id, editText)
    setSaving(false)
    if (success) setEditing(null)
  }
  const confirmDelete = async () => {
    const success = await deleteMessage(deleting.message.id, deleting.scope)
    if (success) setDeleting(null)
  }
  const copyMessage = async (content) => {
    try {
      await navigator.clipboard.writeText(content)
      toast.success('Message copied')
    } catch {
      toast.error('Could not copy message')
    }
  }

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
            onEdit={() => { setEditing(message); setEditText(message.content || '') }}
            onDelete={(scope) => setDeleting({ message, scope })}
            onCopy={copyMessage}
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
      {editing && (
        <Modal title="Edit message" onClose={() => setEditing(null)}>
          <form onSubmit={saveEdit}>
            <label className="field">
              <span>Message</span>
              <textarea value={editText} onChange={(event) => setEditText(event.target.value)} maxLength={4000} autoFocus />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn btn-quiet" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn" disabled={saving || !editText.trim() || editText.trim() === editing.content}>Save</button>
            </div>
          </form>
        </Modal>
      )}
      {deleting && (
        <Modal title={deleting.scope === 'everyone' ? 'Delete for everyone?' : 'Delete for me?'} onClose={() => setDeleting(null)}>
          <p>This message will {deleting.scope === 'everyone' ? 'be removed for everyone.' : 'only be removed from your chat.'}</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-quiet" onClick={() => setDeleting(null)}>Cancel</button>
            <button type="button" className="btn btn-danger" onClick={confirmDelete}>Delete</button>
          </div>
        </Modal>
      )}
    </>
  )
}
