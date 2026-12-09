import { Navigate, Outlet } from 'react-router-dom'
import ChatProvider from '../context/ChatContext.jsx'
import CallProvider from '../context/CallContext.jsx'
import { useAuth } from '../hooks/useAuth.js'
import EmptyState from './EmptyState.jsx'

export default function ProtectedRoute() {
  const { token, user, loading, error, retry } = useAuth()

  if (!token) return <Navigate to="/login" replace />
  if (loading) {
    return (
      <main className="centered">
        {error ? <EmptyState title="Could not connect" text={error} onRetry={retry} /> : <p role="status">Loading…</p>}
      </main>
    )
  }

  // Keyed by user so switching accounts never reuses chat state or a socket.
  return (
    <ChatProvider key={user.id}>
      <CallProvider><Outlet /></CallProvider>
    </ChatProvider>
  )
}
