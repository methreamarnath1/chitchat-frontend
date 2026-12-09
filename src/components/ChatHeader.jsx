import { Link } from 'react-router-dom'
import { capitalise, lastSeenText } from '../utils/format.js'
import Avatar from './Avatar.jsx'
import { BackIcon, PhoneIcon, VideoIcon } from './Icons.jsx'
import { useCall } from '../hooks/useCall.js'

export default function ChatHeader({ conversation }) {
  const call = useCall()
  const { id, type, name, image, otherUser, participants } = conversation
  const isGroup = type === 'group'
  const online = participants.filter((p) => p.online).length
  const status = isGroup
    ? `${participants.length} members${online ? `, ${online} online` : ''}`
    : capitalise(lastSeenText(otherUser, 'Active now'))

  const identity = (
    <>
      <Avatar name={name} image={image} group={isGroup} size={38} />
      <span className="chat-title">
        <h2>{name}</h2>
        {status && <span>{status}</span>}
      </span>
    </>
  )

  return (
    <header className="chat-header">
      <Link className="icon-btn back" to="/chats" aria-label="Back to chats"><BackIcon /></Link>
      {isGroup ? (
        <Link className="identity" to={`/groups/${id}/info`} title="Group info">{identity}</Link>
      ) : (
        <div className="identity">{identity}</div>
      )}
      {!isGroup && <button type="button" className="icon-btn" disabled={call.phase !== 'idle'} onClick={() => call.start(id, 'video')} aria-label="Video call"><VideoIcon /></button>}
      {!isGroup && <button type="button" className="icon-btn" disabled={call.phase !== 'idle'} onClick={() => call.start(id, 'audio')} aria-label="Voice call"><PhoneIcon /></button>}
    </header>
  )
}
