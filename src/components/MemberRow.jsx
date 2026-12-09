import { capitalise, lastSeenText } from '../utils/format.js'
import Avatar from './Avatar.jsx'

export default function MemberRow({ member, isSelf, isMemberAdmin, canManage, onPromote, onDemote, onRemove }) {
  return (
    <li className="person">
      <Avatar name={member.name} image={member.profileImage} online={member.online} size={44} />
      <div className="person-text">
        <strong>
          {member.name}{isSelf && ' (you)'}
          {isMemberAdmin && <span className="admin-badge">Admin</span>}
        </strong>
        <span>{capitalise(lastSeenText(member)) || member.statusMessage}</span>
      </div>
      {canManage && (
        <div className="person-actions">
          <button className="btn btn-small btn-quiet" onClick={isMemberAdmin ? onDemote : onPromote}>
            {isMemberAdmin ? 'Remove admin' : 'Make admin'}
          </button>
          {!isSelf && <button className="btn btn-small btn-quiet danger-text" onClick={onRemove}>Remove</button>}
        </div>
      )}
    </li>
  )
}
