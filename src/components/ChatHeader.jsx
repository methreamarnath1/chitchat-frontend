import { Link, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { capitalise, lastSeenText } from '../utils/format.js'
import Avatar from './Avatar.jsx'
import { BackIcon, ClearIcon, MoreIcon, PhoneIcon, TrashIcon, VideoIcon } from './Icons.jsx'
import { useCall } from '../hooks/useCall.js'
import { useChat } from '../hooks/useChat.js'
import { useToast } from '../hooks/useToast.js'
import * as api from '../api/endpoints.js'
import Modal from './Modal.jsx'

export default function ChatHeader({ conversation }) {
  const call = useCall()
  const chat = useChat()
  const toast = useToast()
  const navigate = useNavigate()
  const [runningCall, setRunningCall] = useState(null)
  const [confirm, setConfirm] = useState('')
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

  useEffect(() => {
    if (!isGroup) return undefined
    let active = true
    const refresh = async () => {
      try {
        const data = await api.getConversationCall(id)
        if (active) setRunningCall(data.call)
      } catch (error) {
        if (active) toast.error(error.message)
      }
    }
    const socket = chat.socketRef.current
    const refreshIfRelevant = (payload) => {
      if (!payload?.call?.conversationId || payload.call.conversationId === id) refresh()
    }
    refresh()
    socket?.on('gcall:incoming', refreshIfRelevant)
    socket?.on('gcall:ended', refreshIfRelevant)
    socket?.on('gcall:participant_joined', refreshIfRelevant)
    socket?.on('gcall:participant_left', refreshIfRelevant)
    return () => {
      active = false
      socket?.off('gcall:incoming', refreshIfRelevant)
      socket?.off('gcall:ended', refreshIfRelevant)
      socket?.off('gcall:participant_joined', refreshIfRelevant)
      socket?.off('gcall:participant_left', refreshIfRelevant)
    }
  }, [id, isGroup, chat.socketRef, chat.epoch, toast])

  const confirmAction = async () => {
    const action = confirm
    const success = action === 'clear'
      ? await chat.clearConversation(id)
      : await chat.deleteConversation(id)
    if (!success) return
    setConfirm('')
    if (action === 'delete') navigate('/chats', { replace: true })
  }

  return (
    <>
      <header className="chat-header">
        <Link className="icon-btn back" to="/chats" aria-label="Back to chats"><BackIcon /></Link>
        {isGroup ? (
          <Link className="identity" to={`/groups/${id}/info`} title="Group info">{identity}</Link>
        ) : (
          <div className="identity">{identity}</div>
        )}
        <button type="button" className="icon-btn call-action" disabled={call.phase !== 'idle'} onClick={() => isGroup ? call.startGroup(id, 'video') : call.start(id, 'video')} aria-label="Video call" title="Video call"><VideoIcon /></button>
        <button type="button" className="icon-btn call-action" disabled={call.phase !== 'idle'} onClick={() => isGroup ? call.startGroup(id, 'audio') : call.start(id, 'audio')} aria-label="Voice call" title="Voice call"><PhoneIcon /></button>
        <details className="chat-options">
          <summary className="icon-btn" aria-label="Chat options" title="Chat options"><MoreIcon /></summary>
          <div className="chat-options-menu">
            <button type="button" onClick={(event) => { event.currentTarget.closest('details').open = false; setConfirm('clear') }}><ClearIcon />Clear chat</button>
            {!isGroup && <button type="button" onClick={(event) => { event.currentTarget.closest('details').open = false; setConfirm('delete') }}><TrashIcon />Delete chat</button>}
          </div>
        </details>
      </header>
      {isGroup && runningCall && (
        <div className="group-call-banner">
          <span>{runningCall.type === 'video' ? 'Group video call in progress' : 'Group voice call in progress'}</span>
          <button type="button" className="btn btn-small" disabled={call.phase !== 'idle'} onClick={() => call.joinGroup(runningCall.id, runningCall.type, id)}>Join</button>
        </div>
      )}
      {confirm && (
        <Modal title={confirm === 'clear' ? 'Clear chat?' : 'Delete chat?'} onClose={() => setConfirm('')}>
          <p>{confirm === 'clear'
            ? 'This removes your current messages. The conversation will remain in your chat list.'
            : 'This removes the conversation from your chat list. Other participants are not affected.'}</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-quiet" onClick={() => setConfirm('')}>Cancel</button>
            <button type="button" className="btn btn-danger" onClick={confirmAction}>{confirm === 'clear' ? 'Clear chat' : 'Delete chat'}</button>
          </div>
        </Modal>
      )}
    </>
  )
}
