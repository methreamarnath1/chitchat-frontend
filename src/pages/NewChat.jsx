import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fieldErrors } from '../api/client.js'
import { createGroup } from '../api/endpoints.js'
import Modal from '../components/Modal.jsx'
import PeoplePicker from '../components/PeoplePicker.jsx'
import Avatar from '../components/Avatar.jsx'
import { useChat } from '../hooks/useChat.js'

function GroupNameModal({ members, onClose }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const { upsertConversation } = useChat()
  const navigate = useNavigate()

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      const data = await createGroup(name.trim(), members.map((m) => m.id), description.trim())
      upsertConversation(data.conversation)
      navigate(`/chats/${data.conversation.id}`)
    } catch (e) {
      const fields = fieldErrors(e)
      setErrors(e.errors?.length ? fields : { form: e.message })
      setBusy(false)
    }
  }

  return (
    <Modal title="Create your group" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="group-form-intro">Give your group a name and check who’s joining.</p>
        <label className="field">
          <span>Group name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={60} placeholder="e.g. Weekend plans" />
          {errors.name && <small className="field-error">{errors.name}</small>}
        </label>
        <label className="field">
          <span>Description (optional)</span>
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={250} placeholder="What’s this group about?" />
        </label>
        <div className="group-member-preview">
          <span className="group-member-count">{members.length + 1} people</span>
          <div className="group-member-avatars">
            {members.slice(0, 5).map((member) => <Avatar key={member.id} name={member.name} image={member.profileImage} size={34} />)}
            {members.length > 5 && <span className="avatar avatar-overflow">+{members.length - 5}</span>}
          </div>
          <p>{members.map((member) => member.name).join(', ')}</p>
        </div>
        {(errors.participantIds || errors.form) && (
          <p className="form-error" role="alert">{errors.participantIds || errors.form}</p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy || !name.trim()}>{busy ? 'Creating…' : 'Create group'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function NewChat() {
  const [multi, setMulti] = useState(false)
  const [selected, setSelected] = useState([])
  const [naming, setNaming] = useState(false)
  const [busy, setBusy] = useState(false)
  const { startPrivateChat } = useChat()
  const navigate = useNavigate()

  const toggle = (user) =>
    setSelected((list) => {
      if (list.some((u) => u.id === user.id)) return list.filter((u) => u.id !== user.id)
      return multi ? [...list, user] : [user]
    })

  const selectMode = (groupMode) => {
    if (multi && !groupMode) setSelected((list) => list.slice(0, 1))
    setMulti(groupMode)
  }

  const submit = async () => {
    if (multi) return setNaming(true)
    if (!selected[0]) return
    setBusy(true)
    await startPrivateChat(selected[0].id)
    setBusy(false)
  }

  return (
    <section className="page">
      <header className="page-header">
        <button className="link" onClick={() => navigate('/chats')}>Cancel</button>
        <h1>New conversation</h1>
        <span />
      </header>
      <div className="page-body">
        <section className="new-chat-intro">
          <h2>{multi ? 'Bring everyone together' : 'Who would you like to message?'}</h2>
          <p>{multi ? 'Choose people, then give your group a name.' : 'Pick someone from your contacts or search for a person.'}</p>
        </section>
        <div className="conversation-mode" role="group" aria-label="Conversation type">
          <button type="button" className={!multi ? 'active' : ''} aria-pressed={!multi} onClick={() => selectMode(false)}>
            <span className="mode-icon">1:1</span>
            <span><strong>One person</strong><small>Start a private chat</small></span>
          </button>
          <button type="button" className={multi ? 'active' : ''} aria-pressed={multi} onClick={() => selectMode(true)}>
            <span className="mode-icon">＋</span>
            <span><strong>Group</strong><small>Chat with a few people</small></span>
          </button>
        </div>
        {multi && (
          <div className="selected-people-panel" aria-live="polite">
            <div>
              <strong>{selected.length ? `${selected.length} selected` : 'Add people to your group'}</strong>
              <span>{selected.length ? 'Tap a person again to remove them.' : 'You can add more people later.'}</span>
            </div>
            <div className="selected-people-avatars">
              {selected.slice(0, 6).map((member) => (
                <button key={member.id} type="button" onClick={() => toggle(member)} title={`Remove ${member.name}`} aria-label={`Remove ${member.name}`}>
                  <Avatar name={member.name} image={member.profileImage} size={36} />
                  <span aria-hidden="true">×</span>
                </button>
              ))}
              {selected.length > 6 && <span className="selected-more">+{selected.length - 6}</span>}
            </div>
          </div>
        )}
        <PeoplePicker multi={multi} selected={selected} onToggle={toggle} showSelected={false} />
      </div>
      <footer className="page-footer">
        <button className="btn btn-block new-chat-submit" disabled={selected.length === 0 || busy} onClick={submit}>
          {multi ? `Continue${selected.length ? ` · ${selected.length} selected` : ''}` : 'Start chat'}
        </button>
      </footer>
      {naming && <GroupNameModal members={selected} onClose={() => setNaming(false)} />}
    </section>
  )
}
