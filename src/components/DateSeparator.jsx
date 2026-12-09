import { formatDateSeparator } from '../utils/format.js'

export default function DateSeparator({ date }) {
  return <div className="date-separator">{formatDateSeparator(date)}</div>
}
