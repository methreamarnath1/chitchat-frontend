import { Outlet, useLocation } from 'react-router-dom'
import { useState } from 'react'
import { fieldErrors } from '../api/client.js'
import { updateProfile } from '../api/endpoints.js'
import { useAuth } from '../hooks/useAuth.js'
import { useChat } from '../hooks/useChat.js'
import { useCall } from '../hooks/useCall.js'
import Avatar from './Avatar.jsx'
import BottomTabs from './BottomTabs.jsx'
import { CallEndIcon, MicIcon, MicOffIcon, VideoIcon } from './Icons.jsx'
import Sidebar from './Sidebar.jsx'

const TAB_ROUTES = ['/chats', '/contacts', '/statuses', '/calls', '/settings']

function GroupVoiceStage({ call, conversation, currentUser }) {
  const memberById = new Map((conversation?.participants || []).map((member) => [member.id, member]))
  memberById.set(currentUser.id, { ...currentUser, name: currentUser.name || 'You' })
  const activeIds = call.call.participantIds
    || call.call.participants?.map((participant) => typeof participant === 'string' ? participant : participant.id)
    || [currentUser.id]
  const participants = [...new Set([...activeIds, currentUser.id])]
    .map((id) => memberById.get(id) || { id, name: 'Participant' })
  const count = participants.length
  const orbitParticipants = participants.filter((participant) => participant.id !== call.groupSpeakerId)
  const speaker = participants.find((participant) => participant.id === call.groupSpeakerId) || participants[0]
  const speakerMedia = call.groupMedia[speaker.id] || { audio: true, video: true }

  return (
    <section className="group-voice-stage" aria-label="Group call participants">
      <div className="voice-stage-canvas">
        {participants.map((participant) => {
          const speaking = participant.id === call.groupSpeakerId
          const orbitIndex = orbitParticipants.findIndex((person) => person.id === participant.id)
          const angle = (Math.PI * 2 * orbitIndex / Math.max(orbitParticipants.length, 1)) - Math.PI / 2
          const radius = speaking ? 0 : count === 2 ? 31 : 33
          const style = {
            '--participant-x': `${50 + Math.cos(angle) * radius}%`,
            '--participant-y': `${43 + Math.sin(angle) * radius * 0.78}%`,
          }
          const media = call.groupMedia[participant.id] || { audio: true, video: true }
          const isSelf = participant.id === currentUser.id
          return (
            <div
              key={participant.id}
              className={`voice-participant ${speaking ? 'speaking' : ''} ${radius === 0 ? 'featured' : 'orbiting'}`}
              style={style}
              aria-label={`${participant.name}${speaking ? ', speaking' : ''}${media.audio ? '' : ', muted'}`}
            >
              <div className="voice-avatar-wrap">
                <Avatar name={participant.name} image={participant.profileImage} size={speaking || count === 1 ? 116 : 72} />
                {!media.audio && <span className="voice-muted-mark" aria-label="Muted">⌁</span>}
              </div>
              <span className="voice-participant-name">{isSelf ? 'You' : participant.name}</span>
              {speaking && <span className="voice-speaking-label">Speaking</span>}
            </div>
          )
        })}
        <div className="voice-stage-caption">
          <strong>{conversation?.name || call.call.name || 'Group voice call'}</strong>
          <span>{count} {count === 1 ? 'person' : 'people'} in the call</span>
        </div>
      </div>
      <aside className="voice-call-details" aria-label="Voice call details">
        <div className="voice-details-heading">Participants <span>{count}</span></div>
        <div className="voice-call-members">
          {participants.map((participant) => {
            const speaking = participant.id === call.groupSpeakerId
            const media = call.groupMedia[participant.id] || { audio: true, video: true }
            return (
              <div className={`voice-call-member ${speaking ? 'speaking' : ''}`} key={participant.id}>
                <Avatar name={participant.name} image={participant.profileImage} size={38} />
                <span><strong>{participant.id === currentUser.id ? 'You' : participant.name}</strong><small>{speaking ? 'Speaking' : media.audio ? 'Listening' : 'Muted'}</small></span>
                <i className={speaking ? 'voice-member-live' : ''} />
              </div>
            )
          })}
        </div>
        <div className="voice-now-speaking">
          <span className="voice-details-heading">Now speaking</span>
          <div className="voice-speaker-card">
            <Avatar name={speaker.name} image={speaker.profileImage} size={42} />
            <span><strong>{speaker.id === currentUser.id ? 'You' : speaker.name}</strong><small>{speakerMedia.audio ? 'Live audio' : 'Muted'}</small></span>
            <i />
          </div>
        </div>
      </aside>
    </section>
  )
}

export default function AppShell() {
  const { pathname } = useLocation()
  const chat = useChat()
  const { connected, epoch } = chat
  const { user, setUser } = useAuth()
  const call = useCall()
  const [phonePrompt, setPhonePrompt] = useState(user?.phone === '')
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const isList = pathname === '/chats'
  const voiceCallConversation = call.call?.isGroup
    ? chat.conversations.items.find((item) => item.id === call.call.conversationId)
    : null
  const voiceCallTitle = call.call?.isGroup
    ? call.call?.name || voiceCallConversation?.name || 'Group voice call'
    : call.call?.callee?.name || call.call?.caller?.name || 'Voice call'

  const savePhone = async (event) => {
    event.preventDefault()
    setPhoneError('')
    try {
      const data = await updateProfile({ phone: phone.trim() })
      setUser(data.user)
      setPhonePrompt(false)
    } catch (e) {
      setPhoneError(fieldErrors(e).phone || e.message)
    }
  }

  return (
    <div className={`shell ${isList ? 'show-list' : 'show-pane'} ${TAB_ROUTES.includes(pathname) ? 'has-tabs' : ''}`}>
      <Sidebar />
      <main className="pane">
        {!connected && epoch > 0 && <p className="offline-banner" role="status">Reconnecting…</p>}
        {phonePrompt && (
          <form className="phone-banner" onSubmit={savePhone} noValidate>
            <label>
              <span>Add your phone number</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+919876543210" aria-label="Phone number" />
            </label>
            {phoneError && <small className="field-error">{phoneError}</small>}
            <button className="btn btn-small" disabled={!phone.trim()}>Save</button>
            <button type="button" className="link" onClick={() => setPhonePrompt(false)}>Dismiss</button>
          </form>
        )}
        <Outlet />
      </main>
      <BottomTabs />
      {call.phase !== 'idle' && (
        <div className="call-overlay" role="dialog" aria-modal="true" aria-label={`${call.call?.type === 'video' ? 'Video' : 'Voice'} ${call.call?.isGroup ? 'group call' : 'call'}`}>
          {call.phase === 'ringing' && (
            <div className="call-screen">
              <span className="call-kicker">Incoming {call.call?.isGroup ? 'group ' : ''}{call.call?.type === 'video' ? 'video' : 'voice'} call</span>
              <div className="call-avatar" aria-hidden="true">
                {(call.call?.isGroup ? call.call?.name : call.call?.caller?.name)?.[0]?.toUpperCase() || 'C'}
              </div>
              <h1>{call.call?.isGroup ? call.call?.name || 'Group call' : call.call?.caller?.name || 'Incoming call'}</h1>
              <p>{call.call?.isGroup ? 'Incoming group call' : call.call?.type === 'video' ? 'Video call' : 'Voice call'}</p>
              <div className="call-actions">
                <button className="btn btn-danger" onClick={call.reject}>Decline</button>
                <button className="btn" onClick={call.accept}>{call.call?.isGroup ? 'Join' : 'Accept'}</button>
              </div>
            </div>
          )}
          {call.phase === 'calling' && (
            <div className="call-screen">
              <span className="call-kicker">{call.call?.type === 'video' ? 'Video' : 'Voice'} call</span>
              <div className="call-avatar" aria-hidden="true">{call.call?.callee?.name?.[0]?.toUpperCase() || 'C'}</div>
              <h1>{call.call?.callee?.name || 'Calling…'}</h1>
              <p>Calling…</p>
              <button className="btn btn-danger" onClick={call.hangUp}>Cancel</button>
            </div>
          )}
          {(call.phase === 'connecting' || call.phase === 'active') && (
            <div className={`call-screen active-call ${call.call?.type === 'video' ? '' : 'voice voice-call-layout'}`}>
              {call.call?.type === 'audio' && (
                <header className="voice-call-header">
                  <div className="voice-call-brand"><img src="/favicon.svg" alt="" /><span>chitchat</span></div>
                  <div className="voice-call-heading">
                    <strong>{voiceCallTitle}</strong>
                    <small>{call.call?.isGroup ? `${voiceCallConversation?.participants?.length || 0} people · Voice call` : 'Voice call'}</small>
                  </div>
                  <span className="voice-call-live"><i />LIVE</span>
                </header>
              )}
              {call.call?.isGroup ? (
                <>
                  {call.call.type === 'audio' && (
                    <GroupVoiceStage
                      call={call}
                      conversation={chat.conversations.items.find((item) => item.id === call.call.conversationId)}
                      currentUser={user}
                    />
                  )}
                  {call.call.type === 'video' && (
                    <div className="group-remote-grid">
                      {Object.entries(call.groupStreams).map(([userId, stream]) => (
                        <video key={userId} className="group-remote-video" ref={(el) => { if (el && el.srcObject !== stream) el.srcObject = stream }} autoPlay playsInline />
                      ))}
                    </div>
                  )}
                  {call.call.type === 'audio' && Object.entries(call.groupStreams).map(([userId, stream]) => (
                    <audio key={userId} autoPlay ref={(el) => { if (el && el.srcObject !== stream) el.srcObject = stream }} />
                  ))}
                  {call.call.type === 'video' && call.localStream && <video className="local-video" ref={(el) => { if (el && el.srcObject !== call.localStream) el.srcObject = call.localStream }} autoPlay playsInline muted />}
                  {call.call.type === 'video' && <h1>{call.call.name || 'Group call'}</h1>}
                  {Object.entries(call.groupMedia).filter(([, state]) => !state.audio || (call.call.type === 'video' && !state.video)).map(([userId, state]) => (
                    <span className="muted" key={userId}>
                      Participant {state.audio ? '' : 'muted'}{!state.audio && call.call.type === 'video' && !state.video ? ', ' : ''}{call.call.type === 'video' && !state.video ? 'camera off' : ''}
                    </span>
                  ))}
                </>
              ) : (
                <>
                  {call.call?.type === 'video' && call.remoteStream
                    ? <video className="remote-video" ref={(el) => { if (el && el.srcObject !== call.remoteStream) el.srcObject = call.remoteStream }} autoPlay playsInline />
                    : <div className="call-avatar">{call.call?.callee?.name?.[0] || call.call?.caller?.name?.[0] || 'C'}</div>}
                  {call.call?.type === 'video' && call.localStream && <video className="local-video" ref={(el) => { if (el && el.srcObject !== call.localStream) el.srcObject = call.localStream }} autoPlay playsInline muted />}
                  {call.call?.type === 'audio' && call.remoteStream && <audio autoPlay ref={(el) => { if (el && el.srcObject !== call.remoteStream) el.srcObject = call.remoteStream }} />}
                  {!call.peerMedia.audio && <span className="muted">Peer muted</span>}
                  {call.call?.type === 'video' && !call.peerMedia.video && <span className="muted">Peer camera off</span>}
                </>
              )}
              <div className="call-actions">
                <button className="btn btn-quiet" onClick={call.toggleMute}>{call.muted ? <MicOffIcon /> : <MicIcon />}{call.muted ? 'Unmute' : 'Mute'}</button>
                {call.call?.type === 'video' && <button className="btn btn-quiet" onClick={call.toggleCamera}><VideoIcon />{call.cameraOff ? 'Camera on' : 'Camera off'}</button>}
                <button className="btn btn-danger" onClick={call.hangUp}><CallEndIcon />{call.call?.isGroup ? 'Leave call' : 'Hang up'}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
