import { SearchIcon } from './Icons.jsx'

export default function SearchInput({ value, onChange, label, maxLength }) {
  return (
    <label className="search">
      <SearchIcon />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Search" aria-label={label} maxLength={maxLength} />
    </label>
  )
}
