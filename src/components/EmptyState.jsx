/** Empty and error states. Passing onRetry adds a retry button. */
export default function EmptyState({ title, text, onRetry, children }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {onRetry && <button type="button" className="btn" onClick={onRetry}>Retry</button>}
      {children}
    </div>
  )
}
