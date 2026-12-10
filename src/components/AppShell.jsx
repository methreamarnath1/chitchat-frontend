import { Outlet, useLocation } from 'react-router-dom'
import { useState } from 'react'
import { fieldErrors } from '../api/client.js'
import { updateProfile } from '../api/endpoints.js'
import { useAuth } from '../hooks/useAuth.js'
import { useChat } from '../hooks/useChat.js'
import { useCall } from '../hooks/useCall.js'
import BottomTabs from './BottomTabs.jsx'
import Sidebar from './Sidebar.jsx'

const TAB_ROUTES = ['/chats', '/contacts', '/statuses', '/calls', '/settings']

export default function AppShell() {
  const { pathname } = useLocation()
  const { connected, epoch } = useChat()
  const { user, setUser } = useAuth()
  const call = useCall()
  const [phonePrompt, setPhonePrompt] = useState(user?.phone === '')
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const isList = pathname === '/chats'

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
              <h1>{call.call?.isGroup ? call.call?.name || 'Group call' : call.call?.caller?.name || 'Incoming call'}</h1>
              <p>{call.call?.isGroup ? 'Incoming group call' : call.call?.type === 'video' ? 'Video call' : 'Voice call'}</p>
              <div className="call-actions">
                <button className="btn btn-danger" onClick={call.reject}>Decline</button>
                <button className="btn" onClick={call.accept}>{call.call?.isGroup ? 'Join' : 'Accept'}</button>
              </div>
            </div>
          )}
          {call.phase === 'calling' && (
            <div className="call-screen"><h1>{call.call?.callee?.name || 'Calling…'}</h1><p>Calling…</p><button className="btn btn-danger" onClick={call.hangUp}>Cancel</button></div>
          )}
          {(call.phase === 'connecting' || call.phase === 'active') && (
            <div className={`call-screen active-call ${call.call?.type === 'video' ? '' : 'voice'}`}>
              {call.call?.isGroup ? (
                <>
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
                  <h1>{call.call.name || 'Group call'}</h1>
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
                <button className="btn btn-quiet" onClick={call.toggleMute}>{call.muted ? 'Unmute' : 'Mute'}</button>
                {call.call?.type === 'video' && <button className="btn btn-quiet" onClick={call.toggleCamera}>{call.cameraOff ? 'Camera on' : 'Camera off'}</button>}
                <button className="btn btn-danger" onClick={call.hangUp}>{call.call?.isGroup ? 'Leave call' : 'Hang up'}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
