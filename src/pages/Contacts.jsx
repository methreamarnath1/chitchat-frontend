import { useEffect, useState } from 'react'
import Avatar from '../components/Avatar.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Modal from '../components/Modal.jsx'
import SearchInput from '../components/SearchInput.jsx'
import SegmentedControl from '../components/SegmentedControl.jsx'
import Skeleton from '../components/Skeleton.jsx'
import { useChat } from '../hooks/useChat.js'
import { usePeople } from '../hooks/usePeople.js'
import { capitalise, lastSeenText } from '../utils/format.js'
import { addContact, matchContacts, createPrivateConversation } from '../api/endpoints.js'
import { useToast } from '../hooks/useToast.js'

const TABS = [
  { value: 'contacts', label: 'Contacts' },
  { value: 'everyone', label: 'Everyone' },
]

function PersonRow({ user, children }) {
  return (
    <li className="person">
      <Avatar name={user.name} image={user.profileImage} online={user.online} />
      <div className="person-text">
        <strong>{user.name}</strong>
        <span>{capitalise(lastSeenText(user)) || user.statusMessage}</span>
      </div>
      <div className="person-actions">{children}</div>
    </li>
  )
}

function ContactList() {
  const { contacts, loadContacts, removeContact, startPrivateChat } = useChat()
  const [removing, setRemoving] = useState(null)

  if (contacts.status === 'error') return <EmptyState title="Could not load contacts" text={contacts.error} onRetry={loadContacts} />
  if (contacts.status !== 'ready') return <Skeleton />
  if (contacts.items.length === 0) {
    return <EmptyState title="No contacts yet" text="Find people under Everyone and add them." />
  }

  const confirm = () => {
    removeContact(removing.contactId)
    setRemoving(null)
  }

  return (
    <>
      <ul className="people">
        {contacts.items.map((contact) => (
          <PersonRow key={contact.contactId} user={contact.user}>
            <button className="btn btn-small" onClick={() => startPrivateChat(contact.user.id)}>Message</button>
            <button className="btn btn-small btn-quiet" onClick={() => setRemoving(contact)}>Remove</button>
          </PersonRow>
        ))}
      </ul>
      {removing && (
        <Modal title="Remove contact" onClose={() => setRemoving(null)}>
          <p>Remove {removing.user.name} from your contacts?</p>
          <div className="modal-actions">
            <button className="btn btn-quiet" onClick={() => setRemoving(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={confirm}>Remove</button>
          </div>
        </Modal>
      )}
    </>
  )
}

function Everyone() {
  const [text, setText] = useState('')
  const [adding, setAdding] = useState('')
  const { contacts, presence, addContact, startPrivateChat } = useChat()
  const { active, loading, users, error, retry } = usePeople(text)
  const added = new Set(contacts.items.map((c) => c.user.id))

  const add = async (userId) => {
    setAdding(userId)
    await addContact(userId)
    setAdding('')
  }

  let body
  if (!active) body = <EmptyState title="Find people" text="Type at least 2 characters to search." />
  else if (loading) body = <Skeleton />
  else if (error) body = <EmptyState title="Search failed" text={error.errors[0]?.message || error.message} onRetry={retry} />
  else if (users.length === 0) body = <EmptyState title="No one found" text="Try a different name." />
  else {
    body = (
      <ul className="people">
        {users.map((user) => (
          <PersonRow key={user.id} user={{ ...user, ...presence[user.id] }}>
            <button className="btn btn-small" onClick={() => startPrivateChat(user.id)}>Message</button>
            <button className="btn btn-small btn-quiet" disabled={added.has(user.id) || adding === user.id} onClick={() => add(user.id)}>
              {added.has(user.id) ? 'Added' : 'Add contact'}
            </button>
          </PersonRow>
        ))}
      </ul>
    )
  }

  return (
    <>
      <SearchInput value={text} onChange={setText} label="Search everyone" maxLength={60} />
      {body}
    </>
  )
}

function PhoneTools() {
  const [phone, setPhone] = useState('')
  const [matchesText, setMatchesText] = useState('')
  const [matches, setMatches] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const chat = useChat()

  const addByPhone = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await addContact({ phone })
      await chat.loadContacts()
      toast.success('Contact added')
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  const findFriends = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const phones = matchesText.split(/[\s,\n]+/).filter((item) => item)
      const data = await matchContacts(phones)
      setMatches(data.matches)
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  const messagePhone = async (number) => {
    try {
      const data = await createPrivateConversation({ phone: number })
      chat.upsertConversation(data.conversation)
      window.location.assign(`/chats/${data.conversation.id}`)
    } catch (e) {
      toast.error(e.message)
    }
  }

  return (
    <div className="phone-tools">
      <form className="card" onSubmit={addByPhone}>
        <h2>Add by phone number</h2>
        <label className="field"><span>Phone number</span><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+919876543210" /></label>
        {error && <p className="field-error">{error}</p>}
        <button className="btn" disabled={busy || !phone.trim()}>Add contact</button>
      </form>
      <form className="card" onSubmit={findFriends}>
        <h2>Find friends</h2>
        <label className="field"><span>Paste phone numbers</span><textarea value={matchesText} onChange={(e) => setMatchesText(e.target.value)} /></label>
        <button className="btn" disabled={busy || !matchesText.trim()}>Find</button>
      </form>
      {matches.length > 0 && (
        <ul className="people">
          {matches.map((match) => (
            <PersonRow key={match.phone} user={match.user}>
              {match.isContact ? (
                <button className="btn btn-small" onClick={() => messagePhone(match.phone)}>Message</button>
              ) : (
                <button className="btn btn-small" onClick={async () => { await addContact({ phone: match.phone }); await chat.loadContacts() }}>Add</button>
              )}
            </PersonRow>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Contacts() {
  const [tab, setTab] = useState('contacts')
  const { loadContacts } = useChat()

  useEffect(() => {
    loadContacts()
  }, [loadContacts])

  return (
    <section className="page">
      <header className="page-header"><span /><h1>Directory</h1><span /></header>
      <div className="page-body">
        <SegmentedControl options={TABS} value={tab} onChange={setTab} label="Directory view" />
        {tab === 'contacts' ? <ContactList /> : <Everyone />}
        <PhoneTools />
      </div>
    </section>
  )
}
