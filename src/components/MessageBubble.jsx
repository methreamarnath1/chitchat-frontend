import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../hooks/useAuth.js'
import { formatDuration, formatSize, formatTime } from '../utils/format.js'
import { mediaUrl } from '../utils/media.js'
import Avatar from './Avatar.jsx'
import { ComposeIcon, CopyIcon, FileIcon, MoreIcon, PhoneIcon, TrashIcon, VideoIcon } from './Icons.jsx'
import MessageStatus from './MessageStatus.jsx'

function Attachment({ message, onZoom, onMediaLoad }) {
  const { token } = useAuth()
  const { media, messageType, localPreview } = message
  const url = media.url ? mediaUrl(media, token) : ''

  if (messageType === 'image' && (localPreview || url)) {
    const src = localPreview || url
    return (
      <button type="button" className="image-button" onClick={() => onZoom({ src, name: media.name })} aria-label={`Open image ${media.name}`}>
        <img src={src} alt={media.name} onLoad={onMediaLoad} referrerPolicy="no-referrer" />
      </button>
    )
  }
  if (messageType === 'gif' && media.url) {
    return <img className="gif-message" src={media.url} alt={media.name || 'GIF'} onLoad={onMediaLoad} referrerPolicy="no-referrer" />
  }
  if (messageType === 'audio' && url) {
    return (
      <div className="audio-message">
        <audio controls preload="none" src={url} />
        {media.duration != null && <small>{formatDuration(media.duration)}</small>}
      </div>
    )
  }
  if (messageType === 'video' && url) {
    return <video className="video-message" controls preload="metadata" playsInline src={url} onLoadedMetadata={onMediaLoad} />
  }

  const content = (
    <>
      <FileIcon />
      <span>
        <strong>{media.name}</strong>
        <small>{formatSize(media.size)}</small>
      </span>
    </>
  )
  if (!url) return <span className="document">{content}</span>
  return (
    <a className="document" href={url} download={media.name} target="_blank" rel="noreferrer">{content}</a>
  )
}

export default function MessageBubble({ message, mine, isGroup, first, last, showStatus, onRetry, onZoom, onMediaLoad, uploadProgress, onCancel, onEdit, onDelete, onCopy }) {
  const [actionsOpen, setActionsOpen] = useState(false)
  const menuRef = useRef(null)
  const pressTimer = useRef(null)
  const { sender, content, media, status, createdAt } = message
  const failed = status === 'failed'
  const deleted = Boolean(message.deleted)

  useEffect(() => {
    if (!actionsOpen) return undefined
    const closeOnOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target)) setActionsOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setActionsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [actionsOpen])

  useEffect(() => () => window.clearTimeout(pressTimer.current), [])

  const startLongPress = (event) => {
    if (event.button !== 0 || event.target.closest('button, a, input, audio, video')) return
    window.clearTimeout(pressTimer.current)
    pressTimer.current = window.setTimeout(() => setActionsOpen(true), 500)
  }
  const cancelLongPress = () => window.clearTimeout(pressTimer.current)
  const showActions = (event) => {
    event.preventDefault()
    setActionsOpen(true)
  }

  if (message.messageType === 'call') {
    const callType = message.call?.callType === 'video' ? 'video' : 'voice'
    const callStatus = message.call?.status
    const unsuccessfulStatuses = ['missed', 'cancelled', 'no_answer', 'rejected', 'declined', 'failed']
    const missed = unsuccessfulStatuses.includes(callStatus)
    const completed = !missed && (
      ['answered', 'connected', 'completed', 'ended', 'hangup', 'success'].includes(callStatus)
      || Number(message.call?.duration) > 0
    )
    const callTitle = deleted
      ? 'This message was deleted'
      : callStatus === 'missed' || callStatus === 'no_answer'
        ? `Missed ${callType} call`
        : callStatus === 'cancelled'
          ? `Cancelled ${callType} call`
          : callStatus === 'rejected' || callStatus === 'declined'
            ? `Declined ${callType} call`
            : callStatus === 'failed'
              ? `${callType[0].toUpperCase()}${callType.slice(1)} call failed`
          : content || `${callType} call`
    return (
      <div className="call-row">
        <div className={`call-event ${missed ? 'missed' : ''} ${completed ? 'completed' : ''}`}>
          <span className="call-event-icon" aria-hidden="true">
            {callType === 'video' ? <VideoIcon size={19} /> : <PhoneIcon size={18} />}
          </span>
          <span className="call-event-copy">
            <strong>{callTitle}</strong>
            <small>
              {formatTime(createdAt)}
              {message.call?.duration ? ` · ${formatDuration(message.call.duration)}` : ''}
            </small>
          </span>
          {!deleted && (
            <div className="message-actions" ref={menuRef}>
              <button
                className="message-more"
                type="button"
                aria-label="More call message actions"
                aria-haspopup="menu"
                aria-expanded={actionsOpen}
                onClick={() => setActionsOpen((open) => !open)}
              >
                <MoreIcon />
              </button>
              {actionsOpen && (
                <div className="message-menu" role="menu" aria-label="Call message actions">
                  <button type="button" role="menuitem" onClick={() => { setActionsOpen(false); onDelete('me') }}><TrashIcon />Delete for me</button>
                  {mine && <button type="button" role="menuitem" className="danger-action" onClick={() => { setActionsOpen(false); onDelete('everyone') }}><TrashIcon />Delete for everyone</button>}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={`row ${mine ? 'mine' : 'theirs'} ${last ? 'group-end' : ''}`}>
      {!mine && (
        <span className="row-avatar">
          {last && <Avatar name={sender.name} image={sender.profileImage} size={28} />}
        </span>
      )}
      <div className="row-body">
        {!mine && isGroup && first && <span className="sender">{sender.name}</span>}
        <div
          className={`bubble ${last ? 'tail' : ''} ${media ? 'has-media' : ''} ${status === 'pending' ? 'pending' : ''}`}
          onPointerDown={startLongPress}
          onPointerUp={cancelLongPress}
          onPointerLeave={cancelLongPress}
          onPointerCancel={cancelLongPress}
          onContextMenu={showActions}
        >
          <span className="visually-hidden">{mine ? 'You' : sender.name}: </span>
          {deleted
            ? <p className="deleted-message">This message was deleted</p>
            : <>
              {media && <Attachment message={message} onZoom={onZoom} onMediaLoad={onMediaLoad} />}
              {content && <p>{content}</p>}
            </>}
          {status === 'pending' && uploadProgress != null && (
            <div className="upload-progress">
              <progress max="100" value={uploadProgress} aria-label={`Upload progress ${uploadProgress}%`} />
              <button type="button" className="link" onClick={onCancel}>Cancel</button>
            </div>
          )}
        </div>
        {(last || showStatus || failed) && (
          <div className="meta">
            {last && <time dateTime={createdAt}>{formatTime(createdAt)}</time>}
            {message.edited && !deleted && <span>edited</span>}
            {(showStatus || failed) && <MessageStatus status={status} onRetry={onRetry} />}
          </div>
        )}
        {!deleted && status !== 'pending' && status !== 'failed' && (
          <div className="message-actions" ref={menuRef}>
            <button
              className="message-more"
              type="button"
              aria-label="More message actions"
              aria-haspopup="menu"
              aria-expanded={actionsOpen}
              onClick={() => setActionsOpen((open) => !open)}
            >
              <MoreIcon />
            </button>
            {actionsOpen && (
              <div className="message-menu" role="menu" aria-label="Message actions">
                {content && <button type="button" role="menuitem" onClick={() => { setActionsOpen(false); onCopy(content) }}><CopyIcon />Copy message</button>}
                {mine && message.messageType !== 'call' && <button type="button" role="menuitem" onClick={() => { setActionsOpen(false); onEdit() }}><ComposeIcon />Edit message</button>}
                <button type="button" role="menuitem" onClick={() => { setActionsOpen(false); onDelete('me') }}><TrashIcon />Delete for me</button>
                {mine && <button type="button" role="menuitem" className="danger-action" onClick={() => { setActionsOpen(false); onDelete('everyone') }}><TrashIcon />Delete for everyone</button>}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
