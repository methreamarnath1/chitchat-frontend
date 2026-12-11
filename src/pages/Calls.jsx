import { useEffect, useState } from 'react'
import * as api from '../api/endpoints.js'
import EmptyState from '../components/EmptyState.jsx'
import { PhoneIcon, VideoIcon } from '../components/Icons.jsx'
import { useCall } from '../hooks/useCall.js'
import { formatListTime, formatDuration } from '../utils/format.js'

export default function Calls() {
  const call = useCall()
  const [calls, setCalls] = useState([])
  const [nextCursor, setNextCursor] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState('')

  const load = async (before) => {
    try {
      const data = await api.getCalls({ before })
      setCalls((current) => before ? [...current, ...data.calls] : data.calls)
      setNextCursor(data.nextCursor)
      setHasMore(data.hasMore)
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => { load() }, [])

  const callback = (item) => {
    if (item.isGroup || item.call?.isGroup) {
      call.startGroup(item.conversationId, item.type)
      return
    }
    const peer = item.direction === 'outgoing' ? item.callee : item.caller
    if (!peer?.id) return
    call.start(item.conversationId, item.type)
  }

  return (
    <section className="page">
      <header className="page-header"><span /><h1>Calls</h1><span /></header>
      <div className="page-body">
        {error ? <EmptyState title="Could not load calls" text={error} onRetry={() => load()} /> : calls.length === 0 ? <EmptyState title="No calls" text="Voice and video calls appear here." /> : (
          <ul className="calls-list">
            {calls.map((item) => {
              const peer = item.direction === 'outgoing' ? item.callee : item.caller
              const completed = !item.missed && (
                Number(item.duration) > 0
                || ['answered', 'connected', 'completed', 'ended', 'success'].includes(item.status)
              )
              const callState = item.missed ? 'missed' : completed ? 'completed' : ''
              return (
                <li key={item.id}>
                  <button className={`call-history-row ${callState}`} onClick={() => callback(item)}>
                    <span className="call-history-icon">
                      <span aria-hidden="true">{item.direction === 'outgoing' ? '↗' : '↙'}</span>
                      {item.type === 'video' ? <VideoIcon size={17} /> : <PhoneIcon size={17} />}
                    </span>
                    <span className="call-history-name"><strong className={item.missed ? 'danger-text' : ''}>{item.isGroup || item.call?.isGroup ? item.conversation?.name || 'Group call' : peer?.name || 'Unknown'}</strong><small>{formatListTime(item.startedAt)} · {item.duration ? formatDuration(item.duration) : item.status}</small></span>
                    <span>{item.direction}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {hasMore && <button className="btn btn-quiet btn-block" onClick={() => load(nextCursor)}>Load more</button>}
      </div>
    </section>
  )
}
