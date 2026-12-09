import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <main className="centered">
      <h1>Page not found</h1>
      <Link to="/chats">Go to chats</Link>
    </main>
  )
}
