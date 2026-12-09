import { useParams } from 'react-router-dom'
import ChatWindow from '../components/ChatWindow.jsx'
import EmptyState from '../components/EmptyState.jsx'

export default function Chats() {
  const { conversationId } = useParams()
  if (!conversationId) return <EmptyState title="Your messages" text="Select a chat to start messaging." />
  return <ChatWindow key={conversationId} conversationId={conversationId} />
}
