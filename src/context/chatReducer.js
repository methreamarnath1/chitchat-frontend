export const initialState = {
  conversations: { status: 'loading', items: [], error: '' },
  contacts: { status: 'idle', items: [], error: '' },
  messages: {}, // conversationId -> thread
  receipts: {}, // messageId -> receipt that arrived before the message did
  typing: {}, // conversationId -> { userId: true }
  presence: {}, // userId -> { online, lastSeen }
  notifications: { status: 'loading', items: [], unreadCount: 0, error: '' },
  removed: {}, // conversationId -> true
  uploadProgress: {}, // clientMessageId -> percent
}

export const emptyThread = { status: 'loading', items: [], hasMore: false, nextCursor: null, loadingOlder: false, error: '' }

const RANK = { failed: 0, pending: 0, sent: 1, delivered: 2, read: 3 }
const isLocal = (message) => message.status === 'pending' || message.status === 'failed'
const union = (a = [], b = []) => [...new Set([...a, ...b])]

const sameMessage = (a, b) =>
  (a.id && a.id === b.id) ||
  Boolean(a.clientMessageId && a.clientMessageId === b.clientMessageId && a.sender.id === b.sender.id)

/** Combines two copies of one message. Status never moves backwards. */
function combine(old, next) {
  const status = RANK[next.status] >= RANK[old.status] ? next.status : old.status
  return {
    ...old,
    ...next,
    status,
    deliveredTo: union(old.deliveredTo, next.deliveredTo),
    readBy: union(old.readBy, next.readBy),
  }
}

const order = (a, b) => {
  // Unsent messages stay at the bottom, whatever the device clock says.
  if (isLocal(a) !== isLocal(b)) return isLocal(a) ? 1 : -1
  return a.createdAt.localeCompare(b.createdAt) || String(a.id).localeCompare(String(b.id))
}

function mergeMessages(items, incoming) {
  const result = [...items]
  for (const message of incoming) {
    const index = result.findIndex((item) => sameMessage(item, message))
    if (index === -1) result.push(message)
    else result[index] = combine(result[index], message)
  }
  return result.sort(order)
}

function applyReceipt(message, receipt, conversation) {
  const deliveredTo = union(message.deliveredTo, receipt.deliveredTo)
  const readBy = union(message.readBy, receipt.readBy)
  let status = receipt.status || message.status
  if (receipt.readBy?.length) {
    // "read" means every other participant has read it.
    const others = conversation?.participants.filter((p) => p.id !== message.sender.id) || []
    const everyone = conversation?.type !== 'group' || others.every((p) => readBy.includes(p.id))
    status = everyone ? 'read' : message.status
  }
  if (RANK[status] < RANK[message.status]) status = message.status
  return { ...message, status, deliveredTo, readBy }
}

const findConversation = (state, id) => state.conversations.items.find((c) => c.id === id)

const updateConversation = (state, id, change) => ({
  ...state,
  conversations: {
    ...state.conversations,
    items: state.conversations.items.map((c) => (c.id === id ? change(c) : c)),
  },
})

const updateThread = (state, id, change) => ({
  ...state,
  messages: { ...state.messages, [id]: change(state.messages[id] || emptyThread) },
})

/** Applies receipts that were waiting for these messages. */
function withReceipts(state, conversationId, items) {
  const conversation = findConversation(state, conversationId)
  return items.map((m) => (state.receipts[m.id] ? applyReceipt(m, state.receipts[m.id], conversation) : m))
}

function receive(state, message) {
  const id = message.conversationId
  let next = state

  if (state.messages[id]) {
    next = updateThread(next, id, (thread) => ({
      ...thread,
      items: withReceipts(state, id, mergeMessages(thread.items, [message])),
    }))
  }

  const conversation = findConversation(next, id)
  if (!conversation || isLocal(message)) return next
  if (conversation.lastMessageAt && conversation.lastMessageAt >= message.createdAt) return next

  const updated = {
    ...conversation,
    lastMessageAt: message.createdAt,
    lastMessage: {
      id: message.id,
      content: message.content,
      messageType: message.messageType,
      senderId: message.sender.id,
      status: message.status,
      deleted: Boolean(message.deleted),
      createdAt: message.createdAt,
    },
  }
  return {
    ...next,
    conversations: {
      ...next.conversations,
      items: [updated, ...next.conversations.items.filter((c) => c.id !== id)],
    },
  }
}

function updateMessage(state, message) {
  const id = message.conversationId
  let next = state
  if (state.messages[id]) {
    next = updateThread(next, id, (thread) => ({
      ...thread,
      items: thread.items.map((item) => item.id === message.id ? { ...item, ...message } : item),
    }))
  }
  const conversation = findConversation(next, id)
  if (!conversation?.lastMessage || conversation.lastMessage.id !== message.id) return next
  return updateConversation(next, id, (item) => ({
    ...item,
    lastMessage: {
      ...item.lastMessage,
      content: message.content,
      deleted: Boolean(message.deleted),
      messageType: message.messageType,
    },
  }))
}

function deleteMessage(state, { conversationId, messageId, scope, deletedAt }) {
  let next = state
  if (state.messages[conversationId]) {
    next = updateThread(next, conversationId, (thread) => ({
      ...thread,
      items: scope === 'me'
        ? thread.items.filter((item) => item.id !== messageId)
        : thread.items.map((item) => item.id === messageId
          ? { ...item, deleted: true, content: '', media: null, deletedAt }
          : item),
    }))
  }
  if (scope === 'everyone') {
    next = updateConversation(next, conversationId, (conversation) => (
      conversation.lastMessage?.id === messageId
        ? { ...conversation, lastMessage: { ...conversation.lastMessage, content: '', deleted: true } }
        : conversation
    ))
  } else {
    next = updateConversation(next, conversationId, (conversation) => (
      conversation.lastMessage?.id === messageId
        ? { ...conversation, lastMessage: null, lastMessageAt: null }
        : conversation
    ))
  }
  return next
}

function clearConversation(state, id) {
  const next = updateThread(state, id, () => ({ ...emptyThread, status: 'ready' }))
  return updateConversation(next, id, (conversation) => ({
    ...conversation,
    unreadCount: 0,
    lastMessage: null,
    lastMessageAt: null,
  }))
}

function receipt(state, { conversationId, messageIds, change }) {
  const receipts = { ...state.receipts }
  for (const messageId of messageIds) {
    const old = receipts[messageId] || {}
    receipts[messageId] = {
      status: change.status || old.status,
      deliveredTo: union(old.deliveredTo, change.deliveredTo),
      readBy: union(old.readBy, change.readBy),
    }
  }
  const next = { ...state, receipts }
  if (!state.messages[conversationId]) return next
  return updateThread(next, conversationId, (thread) => ({
    ...thread,
    items: withReceipts(next, conversationId, thread.items),
  }))
}

function mergePage(state, { id, page }) {
  return updateThread(state, id, (thread) => {
    const known = thread.items.filter((m) => !isLocal(m))
    const overlaps = page.messages.some((m) => known.some((k) => k.id === m.id))
    // More than a page was missed: drop the old block instead of leaving a hole.
    const gap = thread.status === 'ready' && known.length > 0 && page.hasMore && !overlaps &&
      known[known.length - 1].createdAt < page.messages[0]?.createdAt
    const base = gap ? thread.items.filter(isLocal) : thread.items
    const keepCursor = thread.status === 'ready' && !gap
    return {
      ...thread,
      status: 'ready',
      error: '',
      items: withReceipts(state, id, mergeMessages(base, page.messages)),
      hasMore: keepCursor ? thread.hasMore : page.hasMore,
      nextCursor: keepCursor ? thread.nextCursor : page.nextCursor,
    }
  })
}

function setPresence(state, { userId, online, lastSeen }) {
  const patch = (user) => (user?.id === userId ? { ...user, online, lastSeen } : user)
  return {
    ...state,
    presence: { ...state.presence, [userId]: { online, lastSeen } },
    conversations: {
      ...state.conversations,
      items: state.conversations.items.map((c) => ({
        ...c,
        participants: c.participants.map(patch),
        otherUser: patch(c.otherUser),
      })),
    },
    contacts: { ...state.contacts, items: state.contacts.items.map((c) => ({ ...c, user: patch(c.user) })) },
  }
}

const without = (object, key) => {
  const copy = { ...object }
  delete copy[key]
  return copy
}

export function chatReducer(state, action) {
  switch (action.type) {
    case 'conversations/loaded':
      return {
        ...state,
        presence: {},
        conversations: { status: 'ready', error: '', items: action.items },
        removed: {},
      }
    case 'conversations/failed':
      // A failed refresh keeps the list that is already on screen.
      if (state.conversations.status === 'ready') return state
      return { ...state, conversations: { status: 'error', items: [], error: action.error } }
    case 'conversations/loading':
      return { ...state, conversations: { ...state.conversations, status: 'loading', error: '' } }
    case 'conversation/upsert': {
      const { conversation } = action
      if (state.removed[conversation.id]) return state
      const exists = findConversation(state, conversation.id)
      if (exists) return updateConversation(state, conversation.id, () => conversation)
      return {
        ...state,
        conversations: { ...state.conversations, items: [conversation, ...state.conversations.items] },
      }
    }
    case 'conversation/removed':
      return {
        ...state,
        removed: { ...state.removed, [action.id]: true },
        messages: without(state.messages, action.id),
        conversations: { ...state.conversations, items: state.conversations.items.filter((c) => c.id !== action.id) },
      }
    case 'conversation/restored':
      return { ...state, removed: without(state.removed, action.id) }
    case 'conversation/cleared':
      return action.removed
        ? chatReducer(state, { type: 'conversation/removed', id: action.id })
        : clearConversation(state, action.id)
    case 'conversation/unread':
      return updateConversation(state, action.id, (c) => ({ ...c, unreadCount: action.count }))

    case 'thread/loading':
      return updateThread(state, action.id, (t) => (t.status === 'ready' ? t : { ...t, status: 'loading', error: '' }))
    case 'thread/page':
      return mergePage(state, action)
    case 'thread/failed':
      return updateThread(state, action.id, (t) => (t.status === 'ready' ? t : { ...t, status: 'error', error: action.error }))
    case 'thread/olderStart':
      return updateThread(state, action.id, (t) => ({ ...t, loadingOlder: true }))
    case 'thread/older':
      return updateThread(state, action.id, (t) => ({
        ...t,
        loadingOlder: false,
        items: withReceipts(state, action.id, mergeMessages(t.items, action.page.messages)),
        hasMore: action.page.hasMore,
        nextCursor: action.page.nextCursor,
      }))
    case 'thread/olderFailed':
      return updateThread(state, action.id, (t) => ({ ...t, loadingOlder: false }))

    case 'message/received':
      return receive(state, action.message)
    case 'message/updated':
      return updateMessage(state, action.message)
    case 'message/deleted':
      return deleteMessage(state, action)
    case 'message/status':
      // Local pending <-> failed changes, which combine() would refuse to order.
      return updateThread(state, action.conversationId, (t) => ({
        ...t,
        items: t.items.map((m) =>
          m.clientMessageId === action.clientMessageId && isLocal(m) ? { ...m, status: action.status } : m,
        ),
      }))
    case 'message/discard':
      return updateThread(state, action.conversationId, (t) => ({
        ...t,
        items: t.items.filter((m) => !(m.clientMessageId === action.clientMessageId && isLocal(m))),
      }))
    case 'message/receipt':
      return receipt(state, action)
    case 'message/progress':
      return { ...state, uploadProgress: { ...state.uploadProgress, [action.clientMessageId]: action.progress } }

    case 'typing/set': {
      const current = state.typing[action.conversationId] || {}
      const users = action.isTyping ? { ...current, [action.userId]: true } : without(current, action.userId)
      return { ...state, typing: { ...state.typing, [action.conversationId]: users } }
    }
    case 'typing/reset':
      return { ...state, typing: {} }
    case 'presence/set':
      return setPresence(state, action)

    case 'contacts/loading':
      return { ...state, contacts: { ...state.contacts, status: state.contacts.status === 'ready' ? 'ready' : 'loading', error: '' } }
    case 'contacts/loaded':
      return { ...state, contacts: { status: 'ready', items: action.items, error: '' } }
    case 'contacts/failed':
      if (state.contacts.status === 'ready') return state
      return { ...state, contacts: { status: 'error', items: [], error: action.error } }
    case 'contacts/removed':
      return { ...state, contacts: { ...state.contacts, items: state.contacts.items.filter((c) => c.contactId !== action.contactId) } }

    case 'notifications/loading':
      return { ...state, notifications: { ...state.notifications, status: 'loading', error: '' } }
    case 'notifications/loaded':
      return { ...state, notifications: { status: 'ready', error: '', items: action.items, unreadCount: action.unreadCount } }
    case 'notifications/failed':
      if (state.notifications.status === 'ready') return state
      return { ...state, notifications: { ...state.notifications, status: 'error', error: action.error } }
    case 'notifications/read': {
      const wasUnread = state.notifications.items.some((n) => n.id === action.id && !n.isRead)
      return {
        ...state,
        notifications: {
          ...state.notifications,
          unreadCount: Math.max(0, state.notifications.unreadCount - (wasUnread ? 1 : 0)),
          items: state.notifications.items.map((n) => (n.id === action.id ? { ...n, isRead: true } : n)),
        },
      }
    }
    case 'notifications/readAll':
      return {
        ...state,
        notifications: { ...state.notifications, unreadCount: 0, items: state.notifications.items.map((n) => ({ ...n, isRead: true })) },
      }
    default:
      return state
  }
}
