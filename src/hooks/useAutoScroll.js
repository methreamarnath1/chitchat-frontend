import { useCallback, useLayoutEffect, useRef } from 'react'

const NEAR_BOTTOM = 120

/**
 * Follows new messages while the reader is at the bottom, and keeps the view
 * still when older messages are added above.
 */
export function useAutoScroll({ firstKey, lastKey, lastIsMine, extra }) {
  const ref = useRef(null)
  const fromBottom = useRef(0)
  const previous = useRef({ firstKey: null, lastKey: null })

  const onScroll = useCallback(() => {
    const el = ref.current
    if (el) fromBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight
  }, [])

  const stickIfNearBottom = useCallback(() => {
    const el = ref.current
    if (el && fromBottom.current < NEAR_BOTTOM) el.scrollTop = el.scrollHeight
  }, [])

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const before = previous.current
    const appended = before.lastKey !== lastKey

    if (before.lastKey === null || (appended && (lastIsMine || fromBottom.current < NEAR_BOTTOM))) {
      el.scrollTop = el.scrollHeight
    } else if (!appended && before.firstKey !== firstKey) {
      el.scrollTop = el.scrollHeight - el.clientHeight - fromBottom.current
    } else if (!appended) {
      stickIfNearBottom()
    }

    previous.current = { firstKey, lastKey }
    onScroll()
  }, [firstKey, lastKey, lastIsMine, extra, onScroll, stickIfNearBottom])

  return { ref, onScroll, stickIfNearBottom }
}
