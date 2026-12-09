export default function UserTable({ users, selfId, onEnable, onDisable }) {
  return (
    <table className="user-table">
      <thead>
        <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th><span className="visually-hidden">Action</span></th></tr>
      </thead>
      <tbody>
        {users.map((user) => (
          <tr key={user.id}>
            <td data-label="Name">{user.name}</td>
            <td data-label="Email">{user.email}</td>
            <td data-label="Role">{user.role}</td>
            <td data-label="Status">
              {user.isActive ? 'Active' : 'Disabled'}{user.online && ', online'}
            </td>
            <td>
              <button
                className={`btn btn-small ${user.isActive ? 'btn-quiet danger-text' : ''}`}
                disabled={user.id === selfId}
                title={user.id === selfId ? 'You cannot change your own status' : undefined}
                onClick={() => (user.isActive ? onDisable(user) : onEnable(user))}
              >
                {user.isActive ? 'Disable' : 'Enable'}
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
