import { useState } from 'react'
import { Link } from 'react-router-dom'
import { fieldErrors } from '../api/client.js'
import * as api from '../api/endpoints.js'
import NotificationSettings from '../components/NotificationSettings.jsx'
import ProfileForm from '../components/ProfileForm.jsx'
import Avatar from '../components/Avatar.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { useChat } from '../hooks/useChat.js'
import { useToast } from '../hooks/useToast.js'
import { applyTheme } from '../utils/theme.js'

export default function Settings() {
  const { user, setUser, logout } = useAuth()
  const { loadConversations } = useChat()
  const toast = useToast()
  const [uploading, setUploading] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [privacyBusy, setPrivacyBusy] = useState(false)
  const [themeBusy, setThemeBusy] = useState(false)

  const togglePrivacy = async (event) => {
    setPrivacyBusy(true)
    try {
      const data = await api.updatePrivacy({ showLastSeen: event.target.checked })
      setUser(data.user)
    } catch (e) {
      toast.error(e.message)
      event.target.checked = !event.target.checked
    }
    setPrivacyBusy(false)
  }

  const changeTheme = async (theme) => {
    applyTheme(theme)
    setThemeBusy(true)
    try {
      const data = await api.updatePreferences({ theme })
      setUser(data.user)
    } catch (e) {
      toast.error(e.message)
    }
    setThemeBusy(false)
  }

  const changePicture = async (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const data = await api.updateProfileImage(file)
      setUser(data.user)
      loadConversations()
      toast.success('Profile picture updated')
    } catch (e) {
      toast.error(fieldErrors(e).image || e.message)
    }
    setUploading(false)
  }

  return (
    <section className="page">
      <header className="page-header"><span /><h1>Settings</h1><span /></header>
      <div className="page-body">
        <div className="profile-head">
          <Avatar name={user.name} image={user.profileImage} size={96} />
          <label className="link file-link">
            {uploading ? 'Uploading…' : 'Change picture'}
            <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={changePicture} disabled={uploading} />
          </label>
          <span className="muted">{user.email}</span>
        </div>

        <ProfileForm />
        <NotificationSettings />

        <div className="card">
          <h2>Privacy</h2>
          <label className="toggle">
            <span>Show last seen</span>
            <input type="checkbox" checked={Boolean(user.privacy?.showLastSeen)} onChange={togglePrivacy} disabled={privacyBusy} />
          </label>
        </div>

        <div className="card">
          <h2>Theme</h2>
          <div className="theme-options" role="group" aria-label="Theme">
            {['light', 'dark', 'system'].map((theme) => (
              <button key={theme} type="button" className="btn btn-small" disabled={themeBusy} aria-pressed={(user.preferences?.theme || 'system') === theme} onClick={() => changeTheme(theme)}>
                {theme[0].toUpperCase() + theme.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {user.role === 'admin' && <Link className="btn btn-quiet btn-block" to="/admin">Admin: manage users</Link>}
        <button
          className="btn btn-danger btn-block"
          disabled={leaving}
          onClick={() => { setLeaving(true); logout() }}
        >
          Log out
        </button>
      </div>
    </section>
  )
}
