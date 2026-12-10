import { useAuth } from '../hooks/useAuth.js'
import { formatDuration, formatSize, formatTime } from '../utils/format.js'
import { mediaUrl } from '../utils/media.js'
import Avatar from './Avatar.jsx'
import { FileIcon, PhoneIcon, VideoIcon } from './Icons.jsx'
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

export default function MessageBubble({ message, mine, isGroup, first, last, showStatus, onRetry, onZoom, onMediaLoad, uploadProgress, onCancel, onEdit, onDelete }) {
  const { sender, content, media, status, createdAt } = message
  const failed = status === 'failed'
  const deleted = Boolean(message.deleted)

  if (message.messageType === 'call') {
    const missed = message.call?.status === 'missed' || message.call?.status === 'cancelled'
    return (
      <div className="call-row">
        <div>
          <span className={missed ? 'danger-text' : ''}>
            {deleted ? 'This message was deleted' : <>
              {message.call?.callType === 'video' ? <VideoIcon size={16} /> : <PhoneIcon size={16} />}
              {content}
            </>}
          </span>
          {!deleted && <div className="message-actions">
            <button className="link" type="button" onClick={() => onDelete('me')}>Delete for me</button>
            {mine && <button className="link" type="button" onClick={() => onDelete('everyone')}>Delete for everyone</button>}
          </div>}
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
        <div className={`bubble ${last ? 'tail' : ''} ${media ? 'has-media' : ''} ${status === 'pending' ? 'pending' : ''}`}>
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
          <div className="message-actions">
            {mine && message.messageType !== 'call' && <button className="link" type="button" onClick={onEdit}>Edit</button>}
            <button className="link" type="button" onClick={() => onDelete('me')}>Delete for me</button>
            {mine && <button className="link" type="button" onClick={() => onDelete('everyone')}>Delete for everyone</button>}
          </div>
        )}
      </div>
    </div>
  )
}
