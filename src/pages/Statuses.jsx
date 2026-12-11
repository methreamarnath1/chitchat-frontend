import { useEffect, useRef, useState } from 'react'
import * as api from '../api/endpoints.js'
import Avatar from '../components/Avatar.jsx'
import Modal from '../components/Modal.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { useChat } from '../hooks/useChat.js'
import { useToast } from '../hooks/useToast.js'
import { assetUrl } from '../utils/media.js'
import { PlusIcon } from '../components/Icons.jsx'

function PersonRow({ user }) {
  return (
    <li className="person">
      <Avatar name={user.name} image={user.profileImage} size={42} />
      <div className="person-text"><strong>{user.name}</strong></div>
    </li>
  )
}

export default function Statuses() {
  const { token, user } = useAuth()
  const chat = useChat()
  const toast = useToast()
  const [feed, setFeed] = useState([])
  const [mine, setMine] = useState([])
  const [loading, setLoading] = useState(true)
  const [compose, setCompose] = useState(false)
  const [viewer, setViewer] = useState(null)
  const [statusIndex, setStatusIndex] = useState(0)
  const [text, setText] = useState('')
  const [background, setBackground] = useState('#ff5a1f')
  const [file, setFile] = useState(null)
  const [caption, setCaption] = useState('')
  const [hiddenFrom, setHiddenFrom] = useState([])
  const [viewers, setViewers] = useState([])
  const viewed = useRef(new Set())
  const timer = useRef(null)

  const load = async () => {
    setLoading(true)
    try {
      const [feedData, mineData] = await Promise.all([api.getStatuses(), api.getMyStatuses()])
      const now = Date.now()
      setFeed((feedData.feed || []).map((person) => ({
        ...person,
        statuses: person.statuses.filter((status) => new Date(status.expiresAt).getTime() > now),
      })).filter((person) => person.statuses.length))
      setMine((mineData.statuses || []).filter((status) => new Date(status.expiresAt).getTime() > now))
    } catch (e) {
      toast.error(e.message)
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [chat.epoch])

  useEffect(() => () => clearTimeout(timer.current), [])

  const openStatuses = (statuses) => {
    setViewer(statuses)
    setStatusIndex(0)
  }

  useEffect(() => {
    if (!viewer?.length) return
    const status = viewer[Math.min(statusIndex, viewer.length - 1)]
    if (!status) return
    clearTimeout(timer.current)
    if (!viewed.current.has(status.id)) {
      viewed.current.add(status.id)
      api.viewStatus(status.id).catch(() => {})
    }
    const duration = status.type === 'video'
      ? Math.max(1, Number(status.media?.duration || 5)) * 1000
      : 5000
    timer.current = setTimeout(() => setStatusIndex((index) => index + 1), duration)
    if (statusIndex >= viewer.length) {
      setViewer(null)
    }
  }, [viewer, statusIndex])

  const post = async (event) => {
    event.preventDefault()
    try {
      if (file) {
        if (file.type.startsWith('image/') && file.size > 5 * 1024 * 1024) return toast.error('Images must be 5 MB or smaller')
        if (file.type.startsWith('video/') && file.size > 50 * 1024 * 1024) return toast.error('Videos must be 50 MB or smaller')
        const form = new FormData()
        form.append('file', file)
        if (caption) form.append('content', caption)
        if (hiddenFrom.length) form.append('hiddenFrom', hiddenFrom.join(','))
        await api.createMediaStatus(form)
      } else {
        if (!text.trim()) return
        await api.createTextStatus({ type: 'text', content: text.trim(), backgroundColor: background })
      }
      setCompose(false)
      setText('')
      setCaption('')
      setFile(null)
      await load()
      toast.success('Status posted')
    } catch (e) {
      toast.error(e.message)
    }
  }

  const remove = async (statusId) => {
    try {
      await api.deleteStatus(statusId)
      setViewer(null)
      await load()
    } catch (e) {
      toast.error(e.message)
    }
  }

  const showViewers = async (statusId) => {
    try {
      const data = await api.getStatusViewers(statusId)
      setViewers(data.viewers)
    } catch (e) {
      toast.error(e.message)
    }
  }

  const current = viewer?.[Math.min(statusIndex, viewer.length - 1)]

  return (
    <section className="page page-wide">
      <header className="page-header"><span /><h1>Status</h1><button className="btn btn-small status-add-button" onClick={() => setCompose(true)}><PlusIcon />Add status</button></header>
      <div className="page-body">
        <button className="status-own" onClick={() => mine.length ? openStatuses(mine) : setCompose(true)}>
          <span className="status-own-avatar">
            <Avatar name={user.name} image={user.profileImage} size={58} />
            {!mine.length && <span className="status-add-badge"><PlusIcon size={15} /></span>}
          </span>
          <span className="status-own-copy"><strong>My status</strong><small>{mine.length ? `${mine.length} active · ${mine.reduce((n, s) => n + (s.viewCount || 0), 0)} views` : 'Share a photo, video or update'}</small></span>
        </button>
        {mine.length > 0 && (
          <div className="my-status-list">
            {mine.map((status) => (
              <div className="card status-card" key={status.id}>
                <button className="link" onClick={() => openStatuses([status])}>{status.type === 'text' ? status.content : status.content || 'Photo/video status'}</button>
                <span className="muted">Views {status.viewCount || 0}</span>
                <button className="link" onClick={() => showViewers(status.id)}>Viewers</button>
                <button className="link danger-text" onClick={() => remove(status.id)}>Delete</button>
              </div>
            ))}
          </div>
        )}
        {loading ? <p className="muted">Loading statuses…</p> : feed.length === 0 ? <EmptyState title="No statuses" text="Statuses from your contacts and chats appear here." /> : (
          <ul className="status-feed">
            {feed.map((person) => (
              <li key={person.user.id}>
                <button className="status-person" onClick={() => openStatuses(person.statuses)}>
                  <span className={`status-ring ${person.hasUnviewed ? 'unviewed' : ''}`}><Avatar name={person.user.name} image={person.user.profileImage} size={58} /></span>
                  <span><strong>{person.user.name}</strong><small>{new Date(person.latestAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {compose && (
        <Modal title="Add status" onClose={() => setCompose(false)}>
          <form onSubmit={post}>
            <label className="field"><span>Text (up to 700 characters)</span><textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={700} disabled={Boolean(file)} /></label>
            {!file && <label className="field"><span>Background</span><input type="color" value={background} onChange={(e) => setBackground(e.target.value)} /></label>}
            <label className="field"><span>Photo or video</span><input type="file" accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm,video/quicktime" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
            {file && <label className="field"><span>Caption</span><input value={caption} onChange={(e) => setCaption(e.target.value)} /></label>}
            <label className="field"><span>Hide from (comma-separated user ids)</span><input value={hiddenFrom.join(',')} onChange={(e) => setHiddenFrom(e.target.value.split(',').map((id) => id.trim()).filter(Boolean))} /></label>
            <div className="modal-actions"><button type="button" className="btn btn-quiet" onClick={() => setCompose(false)}>Cancel</button><button className="btn" disabled={!text.trim() && !file}>Post</button></div>
          </form>
        </Modal>
      )}

      {viewer && current && (
        <div className="status-viewer" role="dialog" aria-label="Status viewer" onPointerDown={() => clearTimeout(timer.current)} onPointerUp={() => {
          const status = viewer[Math.min(statusIndex, viewer.length - 1)]
          const duration = status.type === 'video' ? Math.max(1, Number(status.media?.duration || 5)) * 1000 : 5000
          timer.current = setTimeout(() => setStatusIndex((index) => index + 1), duration)
        }}>
          <div className="status-progress">{viewer.map((status, index) => <span key={status.id} className={index <= statusIndex ? 'active' : ''} />)}</div>
          <button className="icon-btn status-close" onClick={() => setViewer(null)} aria-label="Close status viewer">×</button>
          {current.type === 'text' ? (
            <div className="status-text" style={{ background: current.backgroundColor }}>{current.content}</div>
          ) : current.type === 'video' ? (
            <video autoPlay playsInline src={assetUrl(current.media.url) + `?token=${encodeURIComponent(token)}`} />
          ) : (
            <img src={assetUrl(current.media.url) + `?token=${encodeURIComponent(token)}`} alt={current.content || 'Status'} />
          )}
          <button className="status-nav left" onClick={() => setStatusIndex((index) => Math.max(0, index - 1))} aria-label="Previous status" />
          <button className="status-nav right" onClick={() => setStatusIndex((index) => index + 1)} aria-label="Next status" />
        </div>
      )}
      {viewers.length > 0 && (
        <Modal title="Status viewers" onClose={() => setViewers([])}>
          <ul className="people">{viewers.map((item) => <PersonRow key={item.user.id} user={item.user} />)}</ul>
        </Modal>
      )}
    </section>
  )
}
