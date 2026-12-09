import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'

/** Native dialog: focus trapping and Escape come from the browser. */
export default function Modal({ title, onClose, wide = false, children }) {
  const ref = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])

  const cancel = (event) => {
    event.preventDefault()
    onClose()
  }

  return createPortal(
    <dialog ref={ref} className={`modal ${wide ? 'wide' : ''}`} onCancel={cancel} aria-labelledby={titleId}>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>,
    document.body,
  )
}
