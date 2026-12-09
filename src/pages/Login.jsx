import { Link, Navigate, useLocation } from 'react-router-dom'
import AuthForm from '../components/AuthForm.jsx'
import { useAuth } from '../hooks/useAuth.js'

const FIELDS = [
  { name: 'identifier', label: 'Email or phone number', type: 'text', autoComplete: 'username' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
]

export default function Login() {
  const { token, login } = useAuth()
  const { state } = useLocation()

  if (token) return <Navigate to="/chats" replace />

  return (
    <AuthForm
      title="Log in to ChitChat"
      fields={FIELDS}
      initial={{ identifier: state?.identifier || state?.email || '' }}
      notice={state?.notice}
      submitLabel="Log in"
      onSubmit={login}
      footer={<>New here? <Link to="/register">Create an account</Link></>}
    />
  )
}
