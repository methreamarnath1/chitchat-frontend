import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fieldErrors } from '../api/client.js'
import { createGroup } from '../api/endpoints.js'
import Modal from '../components/Modal.jsx'
import PeoplePicker from '../components/PeoplePicker.jsx'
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
      setErrors(e.errors.length ? fields : { form: e.message })
      setBusy(false)
    }
  }

  return (
    <Modal title="Name your group" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <label className="field">
          <span>Group name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          {errors.name && <small className="field-error">{errors.name}</small>}
        </label>
        <label className="field">
          <span>Description (optional)</span>
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={250} />
        </label>
        <p className="muted">Members: {members.map((m) => m.name).join(', ')}</p>
        {(errors.participantIds || errors.form) && (
          <p className="form-error" role="alert">{errors.participantIds || errors.form}</p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy}>Create group</button>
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

  const toggleMode = () => {
    if (multi) setSelected((list) => list.slice(0, 1))
    setMulti(!multi)
  }

  const submit = async () => {
    if (multi) return setNaming(true)
    setBusy(true)
    await startPrivateChat(selected[0].id)
    setBusy(false)
  }

  return (
    <section className="page">
      <header className="page-header">
        <button className="link" onClick={() => navigate('/chats')}>Cancel</button>
        <h1>{multi ? 'New group' : 'New chat'}</h1>
        <button className="link" onClick={toggleMode} aria-pressed={multi}>{multi ? 'Single' : 'Select'}</button>
      </header>
      <div className="page-body">
        <PeoplePicker multi={multi} selected={selected} onToggle={toggle} />
      </div>
      <footer className="page-footer">
        <button className="btn btn-block" disabled={selected.length === 0 || busy} onClick={submit}>
          {multi ? 'New group' : 'Start chat'}
        </button>
      </footer>
      {naming && <GroupNameModal members={selected} onClose={() => setNaming(false)} />}
    </section>
  )
}
