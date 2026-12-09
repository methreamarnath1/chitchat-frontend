import { useState } from 'react'
import { updateNotificationPreferences } from '../api/endpoints.js'
import { useAuth } from '../hooks/useAuth.js'
import { useToast } from '../hooks/useToast.js'

const TOGGLES = [
  { key: 'messages', label: 'Message notifications' },
  { key: 'groupMessages', label: 'Group message notifications' },
]

export default function NotificationSettings() {
  const { user, setUser } = useAuth()
  const toast = useToast()
  const [saving, setSaving] = useState('')
  const [permission, setPermission] = useState(() => window.Notification?.permission)

  const toggle = async (key, value) => {
    setSaving(key)
    try {
      const data = await updateNotificationPreferences({ [key]: value })
      setUser(data.user)
    } catch (e) {
      toast.error(e.errors[0]?.message || e.message)
    }
    setSaving('')
  }

  return (
    <div className="card">
      <h2>Notifications</h2>
      {TOGGLES.map(({ key, label }) => (
        <label className="toggle" key={key}>
          <span>{label}</span>
          <input
            type="checkbox"
            role="switch"
            checked={user.notificationPreferences[key]}
            disabled={saving !== ''}
            onChange={(e) => toggle(key, e.target.checked)}
          />
        </label>
      ))}
      {permission === 'default' && (
        <button type="button" className="link" onClick={() => Notification.requestPermission().then(setPermission)}>
          Allow browser notifications
        </button>
      )}
      {permission === 'denied' && <p className="muted">Browser notifications are blocked for this site.</p>}
    </div>
  )
}
