import { NavLink } from 'react-router-dom'
import { BellIcon, ChatTabIcon, GroupIcon, PhoneIcon, SettingsTabIcon } from './Icons.jsx'

export default function BottomTabs() {
  return (
    <nav className="tabs" aria-label="Main">
      <NavLink className="rail-brand" to="/chats" aria-label="ChitChat home"><img src="/favicon.svg" alt="" /></NavLink>
      <NavLink to="/contacts"><GroupIcon size={24} /><span>Directory</span></NavLink>
      <NavLink to="/statuses"><BellIcon /><span>Status</span></NavLink>
      <NavLink to="/chats"><ChatTabIcon /><span>Chats</span></NavLink>
      <NavLink to="/calls"><PhoneIcon size={24} /><span>Calls</span></NavLink>
      <NavLink to="/settings"><SettingsTabIcon /><span>Settings</span></NavLink>
    </nav>
  )
}
