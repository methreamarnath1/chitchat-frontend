import { Navigate, Route, Routes } from 'react-router-dom'
import AdminRoute from './components/AdminRoute.jsx'
import AppShell from './components/AppShell.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Admin from './pages/Admin.jsx'
import Chats from './pages/Chats.jsx'
import Contacts from './pages/Contacts.jsx'
import GroupInfo from './pages/GroupInfo.jsx'
import Login from './pages/Login.jsx'
import NewChat from './pages/NewChat.jsx'
import NotFound from './pages/NotFound.jsx'
import Register from './pages/Register.jsx'
import Settings from './pages/Settings.jsx'
import Statuses from './pages/Statuses.jsx'
import Calls from './pages/Calls.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/chats" replace />} />
          <Route path="/chats" element={<Chats />} />
          <Route path="/chats/:conversationId" element={<Chats />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/new" element={<NewChat />} />
          <Route path="/groups/:id/info" element={<GroupInfo />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/statuses" element={<Statuses />} />
          <Route path="/calls" element={<Calls />} />
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<Admin />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
