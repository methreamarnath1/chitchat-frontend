import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useChat } from '../hooks/useChat.js'
import ConversationList from './ConversationList.jsx'
import { ComposeIcon } from './Icons.jsx'
import NotificationsMenu from './NotificationsMenu.jsx'
import SearchInput from './SearchInput.jsx'
import SegmentedControl from './SegmentedControl.jsx'

const FILTERS = [
  { value: 'contacts', label: 'Contacts' },
  { value: 'everyone', label: 'Everyone' },
]

export default function Sidebar() {
  const [filter, setFilter] = useState('everyone')
  const [search, setSearch] = useState('')
  const { loadContacts } = useChat()

  useEffect(() => {
    if (filter === 'contacts') loadContacts()
  }, [filter, loadContacts])

  return (
    <aside className="sidebar">
      <header className="sidebar-header">
        <Link className="link" to="/settings">Edit</Link>
        <h1>Chats</h1>
        <div className="header-actions">
          <NotificationsMenu />
          <Link className="icon-btn accent" to="/new" aria-label="New chat" title="New chat"><ComposeIcon /></Link>
        </div>
      </header>
      <div className="sidebar-tools">
        <SegmentedControl options={FILTERS} value={filter} onChange={setFilter} label="Filter chats" />
        <SearchInput value={search} onChange={setSearch} label="Search chats" />
      </div>
      <ConversationList filter={filter} search={search} />
    </aside>
  )
}
