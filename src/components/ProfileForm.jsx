import { useState } from 'react'
import { fieldErrors } from '../api/client.js'
import { updateProfile } from '../api/endpoints.js'
import { useAuth } from '../hooks/useAuth.js'
import { useToast } from '../hooks/useToast.js'

export default function ProfileForm() {
  const { user, setUser } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(user.name)
  const [statusMessage, setStatusMessage] = useState(user.statusMessage)
  const [phone, setPhone] = useState(user.phone || '')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  // Send only what changed; an unchanged name must not be sent as empty.
  const changes = {}
  if (name !== user.name) changes.name = name.trim()
  if (statusMessage !== user.statusMessage) changes.statusMessage = statusMessage.trim()
  if (phone !== (user.phone || '')) changes.phone = phone.trim()
  const dirty = Object.keys(changes).length > 0

  const submit = async (event) => {
    event.preventDefault()
    setErrors({})
    if (changes.name === '') return setErrors({ name: 'Name cannot be empty' })
    setBusy(true)
    try {
      const data = await updateProfile(changes)
      setUser(data.user)
      setName(data.user.name)
      setStatusMessage(data.user.statusMessage)
      setPhone(data.user.phone || '')
      toast.success('Profile updated')
    } catch (e) {
      setErrors(e.errors.length ? fieldErrors(e) : { form: e.message })
    }
    setBusy(false)
  }

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2>Profile</h2>
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} />
        {errors.name && <small className="field-error">{errors.name}</small>}
      </label>
      <label className="field">
        <span>Status message</span>
        <input value={statusMessage} onChange={(e) => setStatusMessage(e.target.value)} />
        {errors.statusMessage && <small className="field-error">{errors.statusMessage}</small>}
      </label>
      <label className="field">
        <span>Phone number</span>
        <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" />
        {errors.phone && <small className="field-error">{errors.phone}</small>}
      </label>
      {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
      <button className="btn" disabled={busy || !dirty}>Save</button>
    </form>
  )
}
