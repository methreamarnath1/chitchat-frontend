import { NavLink } from 'react-router-dom'
import { BellIcon, ChatTabIcon, GroupIcon, SettingsTabIcon } from './Icons.jsx'

export default function BottomTabs() {
  return (
    <nav className="tabs" aria-label="Main">
      <NavLink to="/contacts"><GroupIcon size={24} /><span>Directory</span></NavLink>
      <NavLink to="/statuses"><BellIcon /><span>Status</span></NavLink>
      <NavLink to="/chats"><ChatTabIcon /><span>Chats</span></NavLink>
      <NavLink to="/calls"><span aria-hidden="true">☎</span><span>Calls</span></NavLink>
      <NavLink to="/settings"><SettingsTabIcon /><span>Settings</span></NavLink>
    </nav>
  )
}
