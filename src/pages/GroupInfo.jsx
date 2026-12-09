import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { fieldErrors } from '../api/client.js'
import * as api from '../api/endpoints.js'
import AddMembersModal from '../components/AddMembersModal.jsx'
import Avatar from '../components/Avatar.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { BackIcon } from '../components/Icons.jsx'
import MemberRow from '../components/MemberRow.jsx'
import Modal from '../components/Modal.jsx'
import Skeleton from '../components/Skeleton.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { useChat } from '../hooks/useChat.js'
import { useToast } from '../hooks/useToast.js'

function GroupDetails({ group, isAdmin }) {
  const [draft, setDraft] = useState(null)
  const [descriptionDraft, setDescriptionDraft] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { upsertConversation } = useChat()
  const toast = useToast()
  const name = draft ?? group.name
  const description = descriptionDraft ?? group.description ?? ''

  const save = async (call) => {
    setBusy(true)
    setError('')
    try {
      const data = await call()
      upsertConversation(data.conversation)
      setDraft(null)
    } catch (e) {
      if (e.errors.length) setError(fieldErrors(e).name || e.errors[0].message)
      else toast.error(e.message)
    }
    setBusy(false)
  }

  const rename = (event) => {
    event.preventDefault()
    save(() => api.renameGroup(group.id, name.trim()))
  }
  const saveDescription = (event) => {
    event.preventDefault()
    save(() => api.updateGroup(group.id, { description: description.trim() }))
  }

  const changePicture = (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (file) save(() => api.updateGroupImage(group.id, file))
  }

  return (
    <div className="profile-head">
      <Avatar name={group.name} image={group.image} group size={96} />
      {isAdmin ? (
        <>
          <label className="link file-link">
            Change picture
            <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={changePicture} disabled={busy} />
          </label>
          <form className="inline-form" onSubmit={rename} noValidate>
            <input value={name} onChange={(e) => setDraft(e.target.value)} aria-label="Group name" />
            <button className="btn btn-small" disabled={busy || !name.trim() || name.trim() === group.name}>Rename</button>
          </form>
          <form className="inline-form" onSubmit={saveDescription} noValidate>
            <input value={description} onChange={(e) => setDescriptionDraft(e.target.value)} aria-label="Group description" maxLength={250} />
            <button className="btn btn-small" disabled={busy || description.trim() === (group.description || '')}>Save description</button>
          </form>
          {error && <small className="field-error">{error}</small>}
        </>
      ) : (
        <>
          <h2>{group.name}</h2>
          {group.description && <p className="muted">{group.description}</p>}
        </>
      )}
    </div>
  )
}

export default function GroupInfo() {
  const { id } = useParams()
  const { user } = useAuth()
  const chat = useChat()
  const { refreshConversation, removeConversation } = chat
  const toast = useToast()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [confirm, setConfirm] = useState(null) // { title, text, action }
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const leaving = useRef(false)

  const group = chat.conversations.items.find((c) => c.id === id)
  const removed = Boolean(chat.removed[id])

  useEffect(() => {
    refreshConversation(id).catch((e) => setError(e.message))
  }, [id, attempt, chat.epoch, refreshConversation])

  useEffect(() => {
    if (!removed) return
    if (!leaving.current) toast.info('You are no longer in this group')
    navigate('/chats', { replace: true })
  }, [removed, navigate, toast])

  if (group && group.type !== 'group') return <Navigate to={`/chats/${id}`} replace />
  if (!group) {
    if (error) return <EmptyState title="Could not load group" text={error} onRetry={() => { setError(''); setAttempt((n) => n + 1) }} />
    return <Skeleton />
  }

  const isAdmin = group.admins.includes(user.id)

  /** Runs a member action and shows the server's message if it fails. */
  const run = async (call) => {
    try {
      const data = await call()
      if (data?.conversation) chat.upsertConversation(data.conversation)
      else await refreshConversation(id)
    } catch (e) {
      toast.error(e.message)
    }
  }

  const leave = async () => {
    leaving.current = true
    try {
      await api.removeGroupMember(id, user.id)
      navigate('/chats', { replace: true })
      removeConversation(id)
    } catch (e) {
      leaving.current = false
      toast.error(e.message)
    }
  }

  const askRemove = (member) =>
    setConfirm({
      title: 'Remove member',
      text: `Remove ${member.name} from ${group.name}?`,
      label: 'Remove',
      action: () => run(() => api.removeGroupMember(id, member.id)),
    })

  return (
    <section className="page">
      <header className="page-header">
        <Link className="icon-btn" to={`/chats/${id}`} aria-label="Back to chat"><BackIcon /></Link>
        <h1>Group info</h1>
        <span />
      </header>
      <div className="page-body">
        <GroupDetails group={group} isAdmin={isAdmin} />
        <div className="section-title">
          <h2>{group.participants.length} members</h2>
          {isAdmin && <button className="link" onClick={() => setAdding(true)}>Add members</button>}
        </div>
        <ul className="people">
          {group.participants.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              isSelf={member.id === user.id}
              isMemberAdmin={group.admins.includes(member.id)}
              canManage={isAdmin}
              onPromote={() => run(() => api.addGroupAdmin(id, member.id))}
              onDemote={() => run(() => api.removeGroupAdmin(id, member.id))}
              onRemove={() => askRemove(member)}
            />
          ))}
        </ul>
        <button
          className="btn btn-danger btn-block"
          onClick={() => setConfirm({ title: 'Leave group', text: `Leave ${group.name}?`, label: 'Leave', action: leave })}
        >
          Leave group
        </button>
      </div>
      {adding && <AddMembersModal group={group} onClose={() => setAdding(false)} />}
      {confirm && (
        <Modal title={confirm.title} onClose={() => setConfirm(null)}>
          <p>{confirm.text}</p>
          <div className="modal-actions">
            <button className="btn btn-quiet" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={() => { setConfirm(null); confirm.action() }}>{confirm.label}</button>
          </div>
        </Modal>
      )}
    </section>
  )
}
