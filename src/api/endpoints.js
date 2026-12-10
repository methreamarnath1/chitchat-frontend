import { request } from './client.js'

const query = (params) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value)
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

const fileForm = (field, file) => {
  const form = new FormData()
  form.append(field, file)
  return form
}

// Auth
export const register = (body) => request('/auth/register', { method: 'POST', body })
export const login = (body) => request('/auth/login', { method: 'POST', body })
export const getMe = () => request('/auth/me')
export const logout = () => request('/auth/logout', { method: 'POST' })

// Users
export const searchUsers = (q, signal) => request(`/users/search${query({ q })}`, { signal })
export const updateProfile = (body) => request('/users/profile', { method: 'PUT', body })
export const updateProfileImage = (file) => request('/users/profile', { method: 'PUT', body: fileForm('image', file) })
export const updateNotificationPreferences = (body) => request('/users/notification-preferences', { method: 'PUT', body })
export const updatePrivacy = (body) => request('/users/privacy', { method: 'PUT', body })
export const updatePreferences = (body) => request('/users/preferences', { method: 'PUT', body })
export const findUserByPhone = (phone) => request(`/users/by-phone/${encodeURIComponent(phone)}`)

// Contacts
export const getContacts = () => request('/contacts')
export const addContact = (body) => request('/contacts', { method: 'POST', body })
export const matchContacts = (phones, countryCode) => request('/contacts/match', { method: 'POST', body: { phones, ...(countryCode ? { countryCode } : {}) } })
export const removeContact = (contactId) => request(`/contacts/${contactId}`, { method: 'DELETE' })

// Conversations and messages
export const getConversations = () => request('/conversations')
export const getConversation = (id) => request(`/conversations/${id}`)
export const createPrivateConversation = (body) => request('/conversations/private', { method: 'POST', body })
export const getMessages = (id, { before, limit = 30 } = {}) =>
  request(`/conversations/${id}/messages${query({ limit, before })}`)
export const sendMessage = (id, body, signal) =>
  request(`/conversations/${id}/messages`, { method: 'POST', body, signal })
export const updateMessage = (id, content) =>
  request(`/messages/${id}`, { method: 'PUT', body: { content } })
export const deleteMessage = (id, scope = 'me') =>
  request(`/messages/${id}${query({ scope })}`, { method: 'DELETE' })
export const clearConversation = (id) =>
  request(`/conversations/${id}/clear`, { method: 'POST' })
export const deleteConversation = (id) =>
  request(`/conversations/${id}`, { method: 'DELETE' })

// Groups
export const createGroup = (name, participantIds, description = '') =>
  request('/groups', { method: 'POST', body: { name, description, participantIds } })
export const renameGroup = (id, name) => request(`/groups/${id}`, { method: 'PUT', body: { name } })
export const updateGroup = (id, body) => request(`/groups/${id}`, { method: 'PUT', body })
export const updateGroupImage = (id, file) => request(`/groups/${id}`, { method: 'PUT', body: fileForm('image', file) })
export const addGroupMembers = (id, userIds) => request(`/groups/${id}/members`, { method: 'POST', body: { userIds } })
export const removeGroupMember = (id, userId) => request(`/groups/${id}/members/${userId}`, { method: 'DELETE' })
export const addGroupAdmin = (id, userId) => request(`/groups/${id}/admins/${userId}`, { method: 'PUT' })
export const removeGroupAdmin = (id, userId) => request(`/groups/${id}/admins/${userId}`, { method: 'DELETE' })

// Notifications
export const getNotifications = () => request('/notifications?limit=50')
export const markNotificationRead = (id) => request(`/notifications/${id}/read`, { method: 'PUT' })
export const markAllNotificationsRead = () => request('/notifications/read-all', { method: 'PUT' })

// GIF library
export const getTrendingGifs = ({ limit = 24, offset = 0 } = {}) =>
  request(`/gifs/trending${query({ limit, offset })}`)
export const searchGifs = (q, { limit = 24, offset = 0 } = {}) =>
  request(`/gifs/search${query({ q, limit, offset })}`)

// Statuses
export const createTextStatus = (body) => request('/statuses', { method: 'POST', body })
export const createMediaStatus = (form) => request('/statuses', { method: 'POST', body: form })
export const getStatuses = () => request('/statuses')
export const getMyStatuses = () => request('/statuses/mine')
export const viewStatus = (id) => request(`/statuses/${id}/view`, { method: 'POST' })
export const getStatusViewers = (id) => request(`/statuses/${id}/viewers`)
export const deleteStatus = (id) => request(`/statuses/${id}`, { method: 'DELETE' })

// Calls
export const getIceServers = () => request('/calls/ice-servers')
export const getCalls = ({ limit = 30, before } = {}) => request(`/calls${query({ limit, before })}`)
export const getConversationCall = (id) => request(`/conversations/${id}/call`)

// Admin
export const getAdminUsers = ({ page, limit, q }, signal) =>
  request(`/admin/users${query({ page, limit, q })}`, { signal })
export const setUserStatus = (userId, isActive) =>
  request(`/admin/users/${userId}/status`, { method: 'PUT', body: { isActive } })
