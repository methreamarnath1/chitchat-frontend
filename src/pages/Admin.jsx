import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import * as api from '../api/endpoints.js'
import EmptyState from '../components/EmptyState.jsx'
import { BackIcon } from '../components/Icons.jsx'
import Modal from '../components/Modal.jsx'
import SearchInput from '../components/SearchInput.jsx'
import Skeleton from '../components/Skeleton.jsx'
import UserTable from '../components/UserTable.jsx'
import { useDebounce } from '../hooks/useDebounce.js'
import { useAuth } from '../hooks/useAuth.js'
import { useToast } from '../hooks/useToast.js'

const LIMIT = 20

export default function Admin() {
  const { user } = useAuth()
  const toast = useToast()
  const [text, setText] = useState('')
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState({ status: 'loading' })
  const [disabling, setDisabling] = useState(null)
  const q = useDebounce(text.trim(), 300)

  useEffect(() => {
    const controller = new AbortController()
    api.getAdminUsers({ page, limit: LIMIT, q }, controller.signal)
      .then((data) => setResult({ status: 'ready', ...data }))
      .catch((e) => {
        if (e.name !== 'AbortError') setResult({ status: 'error', error: e.message })
      })
    return () => controller.abort()
  }, [page, q, version])

  const setStatus = async (target, isActive) => {
    setDisabling(null)
    try {
      await api.setUserStatus(target.id, isActive)
      toast.success(`${target.name} ${isActive ? 'enabled' : 'disabled'}`)
      setVersion((v) => v + 1)
    } catch (e) {
      toast.error(e.message)
    }
  }

  const search = (value) => {
    setText(value)
    setPage(1)
  }

  let body
  if (result.status === 'loading') body = <Skeleton />
  else if (result.status === 'error') {
    body = <EmptyState title="Could not load users" text={result.error} onRetry={() => { setResult({ status: 'loading' }); setVersion((v) => v + 1) }} />
  } else if (result.users.length === 0) body = <EmptyState title="No users found" text="Try a different search." />
  else {
    body = <UserTable users={result.users} selfId={user.id} onEnable={(u) => setStatus(u, true)} onDisable={setDisabling} />
  }

  const pagination = result.pagination

  return (
    <section className="page page-wide">
      <header className="page-header">
        <Link className="icon-btn" to="/settings" aria-label="Back to settings"><BackIcon /></Link>
        <h1>Users</h1>
        <span />
      </header>
      <div className="page-body">
        <SearchInput value={text} onChange={search} label="Search users" />
        {body}
        {pagination && pagination.pages > 1 && (
          <nav className="pager" aria-label="Pagination">
            <button className="btn btn-small btn-quiet" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {pagination.page} of {pagination.pages}</span>
            <button className="btn btn-small btn-quiet" disabled={page >= pagination.pages} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        )}
      </div>
      {disabling && (
        <Modal title="Disable account" onClose={() => setDisabling(null)}>
          <p>Disable {disabling.name}? They are signed out immediately.</p>
          <div className="modal-actions">
            <button className="btn btn-quiet" onClick={() => setDisabling(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={() => setStatus(disabling, false)}>Disable</button>
          </div>
        </Modal>
      )}
    </section>
  )
}
