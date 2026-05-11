import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { adminAPI } from '../utils/api';

export default function AdminPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({});
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  useEffect(() => {
    adminAPI.dashboard().then(({ data }) => setStats(data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = { page, limit: 15 };
    if (search) params.search = search;
    adminAPI.users(params).then(({ data }) => {
      setUsers(data.data);
      setPagination(data.pagination);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [page, search]);

  const handleRoleToggle = async (u) => {
    const newRole = u.role === 'admin' ? 'user' : 'admin';
    if (!confirm(`Change ${u.name} to ${newRole}?`)) return;
    try {
      await adminAPI.updateRole(u._id, newRole);
      setUsers(users.map(x => x._id === u._id ? { ...x, role: newRole } : x));
      showToast(`Role updated to ${newRole}`);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed');
    }
  };

  const handleStatusToggle = async (u) => {
    try {
      await adminAPI.toggleStatus(u._id);
      setUsers(users.map(x => x._id === u._id ? { ...x, isActive: !x.isActive } : x));
      showToast(`User ${u.isActive ? 'deactivated' : 'activated'}`);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed');
    }
  };

  const taskMap = Object.fromEntries((stats?.tasksByStatus || []).map(s => [s._id, s.count]));

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-logo">PrimeTrade <span>admin_panel</span></div>
        <nav className="sidebar-nav">
          <div className="nav-item" onClick={() => navigate('/dashboard')}>
            <span className="nav-dot" />
            My Tasks
          </div>
          <div className="nav-item active">
            <span className="nav-dot" />
            Admin Panel
          </div>
          <div className="nav-item" onClick={() => window.open('/api-docs', '_blank')}>
            <span className="nav-dot" />
            API Docs
          </div>
        </nav>
        <div className="sidebar-footer">
          <div className="user-badge">{user?.name} <span className="role-chip admin">admin</span></div>
          <button className="btn btn-ghost btn-sm" style={{ width: '100%' }} onClick={() => { logout(); navigate('/login'); }}>
            Sign out
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="page-title">Admin Panel</div>
        </header>

        <div className="content">
          {/* Stats */}
          {stats && (
            <div className="stats-row">
              <div className="stat-card">
                <div className="stat-label">Total Users</div>
                <div className="stat-value accent">{stats.stats.totalUsers}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Active Users</div>
                <div className="stat-value">{stats.stats.activeUsers}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Total Tasks</div>
                <div className="stat-value blue">{stats.stats.totalTasks}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Done / In Progress</div>
                <div className="stat-value">{taskMap.done || 0} / {taskMap.in_progress || 0}</div>
              </div>
            </div>
          )}

          {/* User management */}
          <div className="board-header">
            <div className="section-title">// user_management</div>
            <input
              className="search-input"
              placeholder="Search users..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>

          {toast && <div className="alert alert-success" style={{ marginBottom: '1rem' }}>✓ {toast}</div>}

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>Loading...</td></tr>
                ) : users.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>No users found</td></tr>
                ) : users.map(u => (
                  <tr key={u._id}>
                    <td>{u.name}</td>
                    <td className="email-cell">{u.email}</td>
                    <td><span className={`role-chip ${u.role}`}>{u.role}</span></td>
                    <td>
                      <span style={{
                        fontSize: '10px',
                        color: u.isActive ? 'var(--accent)' : 'var(--danger)',
                        fontWeight: 600,
                      }}>
                        {u.isActive ? '● active' : '○ inactive'}
                      </span>
                    </td>
                    <td style={{ color: 'var(--muted)', fontSize: '11px' }}>
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td>
                      {u._id !== user._id && (
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => handleRoleToggle(u)}>
                            {u.role === 'admin' ? 'Demote' : 'Promote'}
                          </button>
                          <button className={`btn btn-sm ${u.isActive ? 'btn-danger' : 'btn-ghost'}`} onClick={() => handleStatusToggle(u)}>
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.pages > 1 && (
            <div className="pagination">
              <button className="btn btn-ghost btn-sm" disabled={!pagination.hasPrev} onClick={() => setPage(p => p - 1)}>← Prev</button>
              <span className="page-info">{pagination.page} / {pagination.pages}</span>
              <button className="btn btn-ghost btn-sm" disabled={!pagination.hasNext} onClick={() => setPage(p => p + 1)}>Next →</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
