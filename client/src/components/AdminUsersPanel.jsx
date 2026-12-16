import { useCallback, useEffect, useState } from 'react';
import { authApi } from '../api/pharmacyApi.js';
import { ROLE_LABELS } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Badge from './Badge.jsx';
import DualDate from './DualDate.jsx';

// Панель администратора: отличие роли admin от user — управление пользователями.
export function AdminUsersPanel() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await authApi.users();
      setUsers(data.users || []);
    } catch (loadError) {
      setError(loadError.message || 'Не удалось загрузить пользователей');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser?.role === 'admin') loadUsers();
  }, [currentUser, loadUsers]);

  if (currentUser?.role !== 'admin') return null;

  const handleRoleChange = async (targetUser, nextRole) => {
    setUpdatingId(targetUser.id);
    try {
      const data = await authApi.updateRole(targetUser.id, nextRole);
      setUsers((prev) => prev.map((item) => (item.id === targetUser.id ? data.user : item)));
      showToast(`Роль ${targetUser.username} изменена на «${ROLE_LABELS[nextRole]}»`, 'success');
    } catch (roleError) {
      showToast(roleError.message || 'Не удалось изменить роль', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (targetUser) => {
    if (!window.confirm(`Удалить пользователя ${targetUser.username}?`)) return;
    setUpdatingId(targetUser.id);
    try {
      await authApi.deleteUser(targetUser.id);
      setUsers((prev) => prev.filter((item) => item.id !== targetUser.id));
      showToast('Пользователь удалён', 'success');
    } catch (deleteError) {
      showToast(deleteError.message || 'Не удалось удалить пользователя', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section className="admin-panel" aria-labelledby="admin-panel-title">
      <header className="section-head">
        <div>
          <h2 id="admin-panel-title">Администрирование пользователей</h2>
          <p className="muted">
            Доступно только роли <code>admin</code>. Обычный пользователь получает ответ 403 на
            <code> /api/auth/users</code> и управляет только каталогом и своими заказами.
          </p>
        </div>
        <Badge color="purple">только admin</Badge>
      </header>

      {loading && <p className="loading">Загрузка пользователей...</p>}
      {error && <div className="form-alert form-alert--error">{error}</div>}

      {!loading && !error && (
        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Пользователь</th>
                <th>Email</th>
                <th>Провайдер</th>
                <th>Роль</th>
                <th>Создан</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {users.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.username}</strong>
                    <div className="muted small">{item.fullName || '—'}</div>
                  </td>
                  <td>{item.email}</td>
                  <td>{item.provider}</td>
                  <td>
                    <select
                      value={item.role}
                      onChange={(event) => handleRoleChange(item, event.target.value)}
                      disabled={updatingId === item.id}
                      aria-label={`Роль пользователя ${item.username}`}
                    >
                      <option value="user">{ROLE_LABELS.user}</option>
                      <option value="admin">{ROLE_LABELS.admin}</option>
                    </select>
                  </td>
                  <td>
                    <DualDate date={item.createdAt} label="Создан" />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-danger btn-xs"
                      onClick={() => handleDelete(item)}
                      disabled={updatingId === item.id || item.id === currentUser.id}
                      title={item.id === currentUser.id ? 'Нельзя удалить себя' : 'Удалить пользователя'}
                    >
                      Удалить
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default AdminUsersPanel;
