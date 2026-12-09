import { useState } from 'react'
import { addGroupMembers } from '../api/endpoints.js'
import { useChat } from '../hooks/useChat.js'
import { useToast } from '../hooks/useToast.js'
import Modal from './Modal.jsx'
import PeoplePicker from './PeoplePicker.jsx'

export default function AddMembersModal({ group, onClose }) {
  const [selected, setSelected] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { upsertConversation } = useChat()
  const toast = useToast()

  const toggle = (user) =>
    setSelected((list) => (list.some((u) => u.id === user.id) ? list.filter((u) => u.id !== user.id) : [...list, user]))

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      const data = await addGroupMembers(group.id, selected.map((u) => u.id))
      upsertConversation(data.conversation)
      if (data.added.length === 0) toast.info('No new members to add')
      onClose()
    } catch (e) {
      setError(e.errors[0]?.message || e.message)
      setBusy(false)
    }
  }

  return (
    <Modal title="Add members" onClose={onClose}>
      <div className="modal-scroll">
        <PeoplePicker multi selected={selected} onToggle={toggle} excludeIds={group.participants.map((p) => p.id)} />
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button className="btn btn-quiet" onClick={onClose}>Cancel</button>
        <button className="btn" disabled={selected.length === 0 || busy} onClick={submit}>Add</button>
      </div>
    </Modal>
  )
}
