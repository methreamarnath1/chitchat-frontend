import Avatar from './Avatar.jsx'

export default function TypingIndicator({ users }) {
  const names = users.map((u) => u.name).join(', ')
  return (
    <div className="row theirs group-end" role="status">
      <span className="row-avatar"><Avatar name={users[0].name} image={users[0].profileImage} size={28} /></span>
      <div className="bubble tail typing">
        <span className="visually-hidden">{names} typing</span>
        <i /><i /><i />
      </div>
    </div>
  )
}
