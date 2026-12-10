import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import * as api from '../api/endpoints.js'
import { API_URL, tokenStore } from '../api/client.js'
import { useAuth } from '../hooks/useAuth.js'
import { ChatContext } from '../hooks/useChat.js'
import { useSocket } from '../hooks/useSocket.js'
import { useToast } from '../hooks/useToast.js'
import { newClientId } from '../utils/media.js'
import { chatReducer, initialState } from './chatReducer.js'

const ACK_TIMEOUT = 10000
const UPLOAD_TIMEOUT = 120000
const TYPING_EXPIRY = 4000
const SLOW_DOWN = 'You are sending messages too quickly'

const isViewing = (activeId, conversationId) =>
  activeId === conversationId && document.visibilityState === 'visible' && document.hasFocus()

export default function ChatProvider({ children }) {
  const { token, user, expire } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [state, dispatch] = useReducer(chatReducer, initialState)

  const stateRef = useRef(state)
  const activeRef = useRef(null)
  const typingTimers = useRef(new Map())
  const drafts = useRef(new Map())
  const files = useRef(new Map()) // clientMessageId -> { file, previewUrl }

  useEffect(() => {
    stateRef.current = state
  })

  // ---- loaders ----
  const loadConversations = useCallback(async () => {
    try {
      const data = await api.getConversations()
      const items = data.conversations.map((c) =>
        isViewing(activeRef.current, c.id) ? { ...c, unreadCount: 0 } : c,
      )
      dispatch({ type: 'conversations/loaded', items })
    } catch (e) {
      dispatch({ type: 'conversations/failed', error: e.message })
    }
  }, [])

  const retryConversations = useCallback(() => {
    dispatch({ type: 'conversations/loading' })
    loadConversations()
  }, [loadConversations])

  const refreshConversation = useCallback(async (id) => {
    try {
      const data = await api.getConversation(id)
      dispatch({ type: 'conversation/upsert', conversation: data.conversation })
      return data.conversation
    } catch (e) {
      if (e.status === 404) dispatch({ type: 'conversation/removed', id })
      throw e
    }
  }, [])

  const loadContacts = useCallback(async () => {
    dispatch({ type: 'contacts/loading' })
    try {
      const data = await api.getContacts()
      dispatch({ type: 'contacts/loaded', items: data.contacts })
    } catch (e) {
      dispatch({ type: 'contacts/failed', error: e.message })
    }
  }, [])

  const loadNotifications = useCallback(async () => {
    try {
      const data = await api.getNotifications()
      dispatch({ type: 'notifications/loaded', items: data.notifications, unreadCount: data.unreadCount })
    } catch (e) {
      dispatch({ type: 'notifications/failed', error: e.message })
    }
  }, [])

  const loadMessages = useCallback(async (id) => {
    dispatch({ type: 'thread/loading', id })
    try {
      const page = await api.getMessages(id)
      dispatch({ type: 'thread/page', id, page })
    } catch (e) {
      dispatch({ type: 'thread/failed', id, error: e.message })
    }
  }, [])

  const loadOlder = useCallback(async (id) => {
    const thread = stateRef.current.messages[id]
    if (!thread?.hasMore || thread.loadingOlder || !thread.nextCursor) return
    stateRef.current = { ...stateRef.current, messages: { ...stateRef.current.messages, [id]: { ...thread, loadingOlder: true } } }
    dispatch({ type: 'thread/olderStart', id })
    try {
      const page = await api.getMessages(id, { before: thread.nextCursor })
      dispatch({ type: 'thread/older', id, page })
    } catch (e) {
      dispatch({ type: 'thread/olderFailed', id })
      toast.error(e.message)
    }
  }, [toast])

  // ---- socket ----
  const setTyping = useCallback((conversationId, userId, isTyping) => {
    const key = `${conversationId}:${userId}`
    clearTimeout(typingTimers.current.get(key))
    typingTimers.current.delete(key)
    dispatch({ type: 'typing/set', conversationId, userId, isTyping })
    if (isTyping) {
      const timer = setTimeout(() => dispatch({ type: 'typing/set', conversationId, userId, isTyping: false }), TYPING_EXPIRY)
      typingTimers.current.set(key, timer)
    }
  }, [])

  const handlers = {
    new_message: (message) => {
      const { conversationId } = message
      const known = stateRef.current.messages[conversationId]?.items.some((m) => m.id === message.id)
      if (known) return
      if (message.sender.id !== user.id) setTyping(conversationId, message.sender.id, false)
      dispatch({ type: 'message/received', message })
      if (!stateRef.current.conversations.items.some((c) => c.id === conversationId)) {
        dispatch({ type: 'conversation/restored', id: conversationId })
        refreshConversation(conversationId).catch(() => {})
      }
    },
    message_delivered: ({ messageId, conversationId, deliveredTo, status }) =>
      dispatch({ type: 'message/receipt', conversationId, messageIds: [messageId], change: { deliveredTo, status } }),
    message_read: ({ conversationId, readerId, messageIds }) =>
      dispatch({ type: 'message/receipt', conversationId, messageIds, change: { readBy: [readerId] } }),
    message_edited: ({ message }) => dispatch({ type: 'message/updated', message }),
    message_deleted: ({ conversationId, messageId, scope, deletedAt }) =>
      dispatch({ type: 'message/deleted', conversationId, messageId, scope, deletedAt }),
    conversation_cleared: ({ conversationId, removed }) =>
      dispatch({ type: 'conversation/cleared', id: conversationId, removed }),
    conversation_read: ({ conversationId, unreadCount }) =>
      dispatch({ type: 'conversation/unread', id: conversationId, count: unreadCount }),
    unread_updated: ({ conversationId, unreadCount }) => {
      const count = isViewing(activeRef.current, conversationId) ? 0 : unreadCount
      dispatch({ type: 'conversation/unread', id: conversationId, count })
    },
    notification: ({ conversationId, content }) => {
      loadNotifications()
      if (isViewing(activeRef.current, conversationId)) return
      const open = () => navigate(`/chats/${conversationId}`)
      toast.info(content, { onClick: open })
      if (window.Notification?.permission === 'granted' && !document.hasFocus()) {
        try {
          const popup = new Notification('ChitChat', { body: content, tag: conversationId })
          popup.onclick = () => {
            window.focus()
            open()
            popup.close()
          }
        } catch {
          // Some mobile browsers only allow notifications from a service worker.
        }
      }
    },
    user_typing: ({ conversationId, userId, isTyping }) => setTyping(conversationId, userId, isTyping),
    user_online: ({ userId }) => dispatch({ type: 'presence/set', userId, online: true, lastSeen: null }),
    user_offline: ({ userId, lastSeen }) => dispatch({ type: 'presence/set', userId, online: false, lastSeen }),
    group_updated: ({ conversationId, action }) => {
      if (action === 'created' || action === 'members_added') {
        dispatch({ type: 'conversation/restored', id: conversationId })
      }
      refreshConversation(conversationId).catch(() => {})
    },
    removed_from_group: ({ conversationId }) => dispatch({ type: 'conversation/removed', id: conversationId }),
    status_posted: () => api.getStatuses().catch(() => {}),
    status_deleted: () => api.getStatuses().catch(() => {}),
    status_viewed: () => api.getStatuses().catch(() => {}),
  }

  const { socketRef, connected, epoch } = useSocket(token, handlers, expire)

  // Initial load, then a resync after every (re)connect.
  useEffect(() => {
    loadConversations()
    loadNotifications()
    if (epoch > 0) {
      dispatch({ type: 'typing/reset' })
      if (stateRef.current.contacts.status === 'ready') loadContacts()
      api.getStatuses().catch(() => {})
    }
  }, [epoch, loadConversations, loadNotifications, loadContacts])

  useEffect(() => {
    const timers = typingTimers.current
    const uploads = files.current
    return () => {
      timers.forEach(clearTimeout)
      uploads.forEach(({ previewUrl }) => previewUrl && URL.revokeObjectURL(previewUrl))
    }
  }, [])

  // ---- actions ----
  const emit = useCallback((event, payload, ack) => {
    const socket = socketRef.current
    if (!socket?.connected) return
    if (ack) socket.emit(event, payload, ack)
    else socket.emit(event, payload)
  }, [socketRef])

  const setActive = useCallback((id) => {
    activeRef.current = id
  }, [])

  const markRead = useCallback((conversationId, messageId) => {
    dispatch({ type: 'conversation/unread', id: conversationId, count: 0 })
    emit('mark_read', { conversationId, messageId }, (res) => {
      if (!res.ok) toast.error(res.error.message)
    })
  }, [emit, toast])

  /** Resolves with the stored message, or rejects with { status, message }. */
  const transmit = useCallback(async (message) => {
    const { conversationId, clientMessageId, content } = message
    const upload = files.current.get(clientMessageId)
    const socket = socketRef.current

    if (upload) {
      const form = new FormData()
      form.append('file', upload.file)
      if (content) form.append('content', content)
      if (upload.duration != null) form.append('duration', String(upload.duration))
      form.append('clientMessageId', clientMessageId)
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        upload.xhr = xhr
        xhr.open('POST', `${API_URL}/conversations/${conversationId}/messages`)
        xhr.setRequestHeader('Authorization', `Bearer ${tokenStore.get()}`)
        xhr.timeout = UPLOAD_TIMEOUT
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) dispatch({ type: 'message/progress', conversationId, clientMessageId, progress: Math.round(event.loaded / event.total * 100) })
        }
        xhr.onload = () => {
          let json
          try { json = JSON.parse(xhr.responseText) } catch { json = null }
          if (xhr.status >= 200 && xhr.status < 300 && json?.success) resolve(json.data.message)
          else reject({ status: xhr.status, message: json?.message || 'Upload failed', errors: json?.errors || [] })
        }
        xhr.onerror = () => reject({ status: 0, message: 'Cannot reach the server' })
        xhr.ontimeout = () => reject({ status: 0, message: 'Upload timed out' })
        xhr.onabort = () => reject({ status: 0, message: 'Upload cancelled', aborted: true })
        xhr.send(form)
      })
    }
    if (!socket?.connected) {
      const data = await api.sendMessage(conversationId, { content, clientMessageId }, AbortSignal.timeout(ACK_TIMEOUT))
      return data.message
    }
    return new Promise((resolve, reject) => {
      socket.timeout(ACK_TIMEOUT).emit('send_message', { conversationId, content, clientMessageId }, (timeout, res) => {
        if (timeout) reject({ status: 0, message: 'No response from the server' })
        else if (!res.ok) reject(res.error)
        else resolve(res.message)
      })
    })
  }, [socketRef])

  const deliver = useCallback(async (message, { isRetry = false } = {}) => {
    const { conversationId, clientMessageId } = message
    try {
      const stored = await transmit(message)
      const localPreview = files.current.get(clientMessageId)?.previewUrl
      dispatch({ type: 'message/received', message: { ...stored, localPreview } })
      return {}
    } catch (e) {
      const isUpload = files.current.has(clientMessageId)
      const rejectedFile = e.status === 413 || e.status === 415
      if (e.aborted) {
        dispatch({ type: 'message/discard', conversationId, clientMessageId })
        return {}
      }
      // 429 on a first text send hands the text back to the composer.
      const restoreDraft = e.status === 429 && !isRetry && !isUpload
      toast.error(e.status === 429 ? SLOW_DOWN : e.message)
      if (restoreDraft || rejectedFile) {
        dispatch({ type: 'message/discard', conversationId, clientMessageId })
      } else {
        dispatch({ type: 'message/status', conversationId, clientMessageId, status: 'failed' })
      }
      return { restoreDraft }
    }
  }, [transmit, toast])

  const send = useCallback((conversationId, content, file, duration) => {
    const clientMessageId = newClientId()
    let media = null
    let previewUrl = ''
    if (file) {
      if (file.type.startsWith('image/')) previewUrl = URL.createObjectURL(file)
      files.current.set(clientMessageId, { file, previewUrl, duration })
      media = { url: '', name: file.name, size: file.size, mimeType: file.type }
    }
    const message = {
      id: `local-${clientMessageId}`,
      conversationId,
      clientMessageId,
      sender: { id: user.id, name: user.name, profileImage: user.profileImage },
      messageType: file ? (file.type.startsWith('audio/') ? 'audio' : file.type.startsWith('video/') ? 'video' : previewUrl ? 'image' : 'file') : 'text',
      content,
      media,
      localPreview: previewUrl,
      status: 'pending',
      deliveredTo: [],
      readBy: [],
      createdAt: new Date().toISOString(),
    }
    dispatch({ type: 'message/received', message })
    return deliver(message)
  }, [deliver, user])

  const sendGif = useCallback((conversationId, gif) => {
    const clientMessageId = newClientId()
    const socket = socketRef.current
    const message = {
      id: `local-${clientMessageId}`,
      conversationId,
      clientMessageId,
      sender: { id: user.id, name: user.name, profileImage: user.profileImage },
      messageType: 'gif',
      content: '',
      media: { url: gif.url, previewUrl: gif.previewUrl, name: gif.title, size: 0, mimeType: 'image/gif' },
      status: 'pending',
      deliveredTo: [],
      readBy: [],
      createdAt: new Date().toISOString(),
    }
    dispatch({ type: 'message/received', message })
    if (!socket?.connected) {
      return api.sendMessage(conversationId, {
        messageType: 'gif', gifUrl: gif.url, gifPreviewUrl: gif.previewUrl, gifTitle: gif.title, clientMessageId,
      }).then((data) => {
        dispatch({ type: 'message/received', message: data.message })
        return {}
      }).catch((e) => {
        dispatch({ type: 'message/status', conversationId, clientMessageId, status: 'failed' })
        toast.error(e.message)
        return {}
      })
    }
    return new Promise((resolve) => {
      socket.timeout(ACK_TIMEOUT).emit('send_message', {
        conversationId,
        messageType: 'gif',
        gifUrl: gif.url,
        gifPreviewUrl: gif.previewUrl,
        gifTitle: gif.title,
        clientMessageId,
      }, (timeout, res) => {
        if (timeout || !res?.ok) {
          dispatch({ type: 'message/status', conversationId, clientMessageId, status: 'failed' })
          toast.error(timeout ? 'No response from the server' : res.error.message)
          resolve({})
        } else {
          dispatch({ type: 'message/received', message: res.message })
          resolve({})
        }
      })
    })
  }, [socketRef, toast, user])

  const cancelSend = useCallback((message) => {
    const upload = files.current.get(message.clientMessageId)
    upload?.xhr?.abort()
  }, [])

  const retry = useCallback((message) => {
    const { conversationId, clientMessageId } = message
    dispatch({ type: 'message/status', conversationId, clientMessageId, status: 'pending' })
    return deliver(message, { isRetry: true })
  }, [deliver])

  const upsertConversation = useCallback((conversation) => {
    dispatch({ type: 'conversation/restored', id: conversation.id })
    dispatch({ type: 'conversation/upsert', conversation })
  }, [])

  const removeConversation = useCallback((id) => dispatch({ type: 'conversation/removed', id }), [])

  const editMessage = useCallback(async (id, content) => {
    try {
      const data = await api.updateMessage(id, content.trim())
      dispatch({ type: 'message/updated', message: data.message })
      return true
    } catch (e) {
      toast.error(e.message)
      return false
    }
  }, [toast])

  const deleteMessage = useCallback(async (id, scope) => {
    try {
      const data = await api.deleteMessage(id, scope)
      dispatch({
        type: 'message/deleted',
        conversationId: data.conversationId,
        messageId: data.messageId,
        scope: data.scope,
        deletedAt: data.deletedAt,
      })
      return true
    } catch (e) {
      toast.error(e.message)
      return false
    }
  }, [toast])

  const clearConversation = useCallback(async (id) => {
    try {
      await api.clearConversation(id)
      dispatch({ type: 'conversation/cleared', id, removed: false })
      return true
    } catch (e) {
      toast.error(e.message)
      return false
    }
  }, [toast])

  const deleteConversation = useCallback(async (id) => {
    try {
      await api.deleteConversation(id)
      dispatch({ type: 'conversation/removed', id })
      return true
    } catch (e) {
      toast.error(e.message)
      return false
    }
  }, [toast])

  const startPrivateChat = useCallback(async (userId) => {
    try {
      const data = await api.createPrivateConversation({ userId })
      upsertConversation(data.conversation)
      navigate(`/chats/${data.conversation.id}`)
    } catch (e) {
      toast.error(e.message)
    }
  }, [navigate, toast, upsertConversation])

  const removeContact = useCallback(async (contactId) => {
    try {
      await api.removeContact(contactId)
      dispatch({ type: 'contacts/removed', contactId })
    } catch (e) {
      toast.error(e.message)
      loadContacts()
    }
  }, [loadContacts, toast])

  const addContact = useCallback(async (userId) => {
    try {
      await api.addContact({ userId })
    } catch (e) {
      toast.error(e.message)
    }
    await loadContacts()
  }, [loadContacts, toast])

  const readNotification = useCallback(async (id) => {
    try {
      await api.markNotificationRead(id)
      dispatch({ type: 'notifications/read', id })
    } catch (e) {
      toast.error(e.message)
    }
  }, [toast])

  const readAllNotifications = useCallback(async () => {
    try {
      await api.markAllNotificationsRead()
      dispatch({ type: 'notifications/readAll' })
    } catch (e) {
      toast.error(e.message)
    }
  }, [toast])

  const retryNotifications = useCallback(() => {
    dispatch({ type: 'notifications/loading' })
    loadNotifications()
  }, [loadNotifications])

  const actions = useMemo(
    () => ({
      loadConversations, retryConversations, refreshConversation, upsertConversation, removeConversation,
      loadMessages, loadOlder, setActive, markRead, send, sendGif, cancelSend, retry, emit, startPrivateChat,
      editMessage, deleteMessage, clearConversation, deleteConversation,
      loadContacts, addContact, removeContact,
      loadNotifications, retryNotifications, readNotification, readAllNotifications,
    }),
    [loadConversations, retryConversations, refreshConversation, upsertConversation, removeConversation,
      loadMessages, loadOlder, setActive, markRead, send, sendGif, cancelSend, retry, emit, startPrivateChat,
    editMessage, deleteMessage, clearConversation, deleteConversation,
      loadContacts, addContact, removeContact,
      loadNotifications, retryNotifications, readNotification, readAllNotifications],
  )

  const value = useMemo(
    () => ({ ...state, ...actions, connected, epoch, drafts, socketRef }),
    [state, actions, connected, epoch, drafts, socketRef],
  )

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}
