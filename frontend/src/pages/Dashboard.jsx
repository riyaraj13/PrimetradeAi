import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { tasksAPI } from '../utils/api';
import TaskModal from '../components/TaskModal';

const STATUSES = ['', 'todo', 'in_progress', 'done'];
const PRIORITIES = ['', 'low', 'medium', 'high'];

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState({});
  const [filters, setFilters] = useState({ status: '', priority: '', page: 1 });
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // null | 'create' | task_object
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page: filters.page, limit: 10 };
      if (filters.status) params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;
      const { data } = await tasksAPI.list(params);
      setTasks(data.data);
      setPagination(data.pagination);
    } catch {
      setError('Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this task?')) return;
    try {
      await tasksAPI.delete(id);
      showToast('Task deleted');
      loadTasks();
    } catch {
      showToast('Failed to delete task');
    }
  };

  const handleSave = () => {
    setModal(null);
    showToast('Task saved ✓');
    loadTasks();
  };

  const statusLabel = { todo: 'Todo', in_progress: 'In Progress', done: 'Done' };

  return (
    <div className="layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          PrimeTrade
          <span>task_manager.v1</span>
        </div>
        <nav className="sidebar-nav">
          <div className="nav-item active">
            <span className="nav-dot" />
            My Tasks
          </div>
          {user?.role === 'admin' && (
            <div className="nav-item" onClick={() => navigate('/admin')}>
              <span className="nav-dot" />
              Admin Panel
            </div>
          )}
          <div className="nav-item" onClick={() => window.open('/api-docs', '_blank')}>
            <span className="nav-dot" />
            API Docs
          </div>
        </nav>
        <div className="sidebar-footer">
          <div className="user-badge">
            {user?.name}
            <span className={`role-chip ${user?.role}`}>{user?.role}</span>
          </div>
          <button className="btn btn-ghost btn-sm" style={{ width: '100%' }} onClick={() => { logout(); navigate('/login'); }}>
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="main">
        <header className="topbar">
          <div className="page-title">Tasks</div>
          <div className="topbar-actions">
            <button className="btn btn-primary btn-sm" onClick={() => setModal('create')}>
              + New Task
            </button>
          </div>
        </header>

        <div className="content">
          {/* Stats */}
          <div className="stats-row">
            <div className="stat-card">
              <div className="stat-label">Total</div>
              <div className="stat-value">{pagination.total ?? '—'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Page</div>
              <div className="stat-value blue">{pagination.page ?? 1} / {pagination.pages ?? 1}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Showing</div>
              <div className="stat-value accent">{tasks.length}</div>
            </div>
          </div>

          {/* Toolbar */}
          <div className="board-header">
            <div className="section-title">// all_tasks</div>
            <div className="filters">
              <select className="filter-select" value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}>
                {STATUSES.map(s => <option key={s} value={s}>{s || 'All Status'}</option>)}
              </select>
              <select className="filter-select" value={filters.priority}
                onChange={(e) => setFilters({ ...filters, priority: e.target.value, page: 1 })}>
                {PRIORITIES.map(p => <option key={p} value={p}>{p || 'All Priority'}</option>)}
              </select>
            </div>
          </div>

          {/* Feedback */}
          {toast && <div className="alert alert-success" style={{ marginBottom: '1rem' }}>✓ {toast}</div>}
          {error && <div className="alert alert-error">{error}</div>}

          {/* Task list */}
          {loading ? (
            <div className="empty"><div className="loader" style={{ margin: '0 auto' }} /></div>
          ) : tasks.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">□</div>
              <div className="empty-text">No tasks found</div>
              <div className="empty-hint">Click "+ New Task" to create one</div>
            </div>
          ) : (
            <div className="task-grid">
              {tasks.map((task) => (
                <div key={task._id} className="task-card">
                  <div className="task-left">
                    <div className="task-title">{task.title}</div>
                    {task.description && <div className="task-desc">{task.description}</div>}
                    <div className="task-meta">
                      <span className={`badge badge-${task.status}`}>{statusLabel[task.status]}</span>
                      <span className={`badge badge-${task.priority}`}>{task.priority}</span>
                      {task.dueDate && (
                        <span style={{ fontSize: '10px', color: 'var(--muted)' }}>
                          due {new Date(task.dueDate).toLocaleDateString()}
                        </span>
                      )}
                      {task.tags?.map(tag => <span key={tag} className="tag">{tag}</span>)}
                    </div>
                  </div>
                  <div className="task-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => setModal(task)}>Edit</button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(task._id)}>Del</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="pagination">
              <button className="btn btn-ghost btn-sm"
                disabled={!pagination.hasPrev}
                onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>
                ← Prev
              </button>
              <span className="page-info">{pagination.page} / {pagination.pages}</span>
              <button className="btn btn-ghost btn-sm"
                disabled={!pagination.hasNext}
                onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>
                Next →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {modal && (
        <TaskModal
          task={modal === 'create' ? null : modal}
          onSave={handleSave}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
