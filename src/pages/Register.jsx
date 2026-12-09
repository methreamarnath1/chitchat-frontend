import { Link, Navigate, useNavigate } from 'react-router-dom'
import { register } from '../api/endpoints.js'
import AuthForm from '../components/AuthForm.jsx'
import { useAuth } from '../hooks/useAuth.js'

const FIELDS = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'countryCode', label: 'Country code', options: [
    { value: '+91', label: 'India +91' },
    { value: '+1', label: 'USA/Canada +1' },
    { value: '+44', label: 'UK +44' },
    { value: '+61', label: 'Australia +61' },
  ] },
  { name: 'phone', label: 'Phone number', type: 'tel', autoComplete: 'tel-national' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password' },
]

export default function Register() {
  const { token } = useAuth()
  const navigate = useNavigate()

  if (token) return <Navigate to="/chats" replace />

  // Registration returns no token, so the user logs in next.
  const submit = async (values) => {
    await register({ name: values.name, email: values.email, phone: values.phone, countryCode: values.countryCode, password: values.password })
    navigate('/login', { state: { identifier: values.email, notice: 'Account created. Log in to continue.' } })
  }

  return (
    <AuthForm
      title="Create your account"
      fields={FIELDS}
      initial={{ countryCode: '+91' }}
      submitLabel="Register"
      onSubmit={submit}
      footer={<>Already registered? <Link to="/login">Log in</Link></>}
    />
  )
}
