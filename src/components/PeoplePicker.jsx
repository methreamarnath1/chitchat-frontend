import { useEffect, useState } from 'react'
import { useChat } from '../hooks/useChat.js'
import { usePeople } from '../hooks/usePeople.js'
import Avatar from './Avatar.jsx'
import EmptyState from './EmptyState.jsx'
import SearchInput from './SearchInput.jsx'
import Skeleton from './Skeleton.jsx'

function sections(users) {
  const sorted = [...users].sort((a, b) => a.name.localeCompare(b.name))
  const result = new Map()
  for (const user of sorted) {
    const first = [...user.name.trim()][0]?.toUpperCase() || '#'
    const letter = /\p{L}/u.test(first) ? first : '#'
    if (!result.has(letter)) result.set(letter, [])
    result.get(letter).push(user)
  }
  return [...result]
}

/**
 * Contacts in A-Z sections. Typing 2+ characters also searches everyone,
 * because the API has no endpoint that lists all users.
 */
export default function PeoplePicker({ multi, selected, onToggle, excludeIds = [], showSelected = true }) {
  const [text, setText] = useState('')
  const { contacts, presence, loadContacts } = useChat()
  const search = usePeople(text)

  useEffect(() => {
    loadContacts()
  }, [loadContacts])

  const term = text.trim().toLowerCase()
  const people = new Map()
  for (const { user } of contacts.items) {
    if (user.name.toLowerCase().includes(term)) people.set(user.id, user)
  }
  for (const user of search.users) people.set(user.id, { ...user, ...presence[user.id] })
  excludeIds.forEach((id) => people.delete(id))

  const isSelected = (id) => selected.some((u) => u.id === id)

  let body = null
  if (people.size === 0) {
    if (search.loading || contacts.status === 'loading') body = <Skeleton />
    else if (search.error) body = <EmptyState title="Search failed" text={search.error.message} onRetry={search.retry} />
    else if (contacts.status === 'error') body = <EmptyState title="Could not load contacts" text={contacts.error} onRetry={loadContacts} />
    else body = <EmptyState title="No one to show" text={search.active ? 'Try a different name.' : 'Search by name to find people.'} />
  }

  return (
    <div className="picker">
      <SearchInput value={text} onChange={setText} label="Search people" maxLength={60} />
      {showSelected && selected.length > 0 && (
        <p className="selected-names" aria-live="polite">Selected: {selected.map((u) => u.name).join(', ')}</p>
      )}
      {body}
      {sections([...people.values()]).map(([letter, users]) => (
        <section key={letter}>
          <h2 className="letter">{letter}</h2>
          <ul className="people">
            {users.map((user) => (
              <li key={user.id}>
                <label className={`person selectable ${isSelected(user.id) ? 'selected' : ''}`}>
                  <Avatar name={user.name} image={user.profileImage} online={user.online} size={44} />
                  <span className="person-text"><strong>{user.name}</strong></span>
                  <input
                    type={multi ? 'checkbox' : 'radio'}
                    name="person"
                    className={multi ? '' : 'visually-hidden'}
                    checked={isSelected(user.id)}
                    onChange={() => onToggle(user)}
                  />
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
