export default function Skeleton({ rows = 5 }) {
  return (
    <div className="skeleton" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton-row">
          <span className="skeleton-circle" />
          <span className="skeleton-lines"><span /><span /></span>
        </div>
      ))}
    </div>
  )
}
