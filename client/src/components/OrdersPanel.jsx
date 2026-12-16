import { useCallback, useEffect, useState } from 'react';
import { ordersApi } from '../api/pharmacyApi.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoney } from '../utils/date.js';
import Badge from './Badge.jsx';
import DualDate from './DualDate.jsx';
import OrderTrackingPanel from './OrderTrackingPanel.jsx';

const STATUS_LABELS = {
  reserved: 'Зарезервирован',
  doctor_notified: 'Врач уведомлён',
  courier: 'Курьер в пути',
  delivered: 'Доставлен',
  cancelled: 'Отменён',
};

const STATUS_COLORS = {
  reserved: 'blue',
  doctor_notified: 'purple',
  courier: 'amber',
  delivered: 'green',
  cancelled: 'red',
};

export function OrdersPanel({ user = null }) {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [trackingId, setTrackingId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const data = await ordersApi.list();
      setOrders(data.orders || []);
    } catch (loadError) {
      setError(loadError.message || 'Не удалось загрузить заказы');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadOrders();
    } else {
      setOrders([]);
      setLoading(false);
    }
  }, [user, loadOrders]);

  const handleRefresh = () => {
    loadOrders();
  };

  const handleCancel = async (order) => {
    const confirmed = window.confirm(`Отменить заказ №${order._id.slice(-6)}? Препараты вернутся на склад.`);
    if (!confirmed) return;
    setCancellingId(order._id);
    try {
      await ordersApi.cancel(order._id);
      showToast('Заказ отменён, препараты возвращены на склад', 'success');
      await loadOrders();
    } catch (cancelError) {
      showToast(cancelError.message || 'Не удалось отменить заказ', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const toggleTracking = (orderId) => {
    setTrackingId((prev) => (prev === orderId ? null : orderId));
  };

  if (!user) return null;

  return (
    <section className="orders-panel" aria-labelledby="orders-panel-title">
      <header className="section-head">
        <div>
          <h2 id="orders-panel-title">{user.role === 'admin' ? 'Все заказы' : 'Мои заказы'}</h2>
          <p className="muted">
            Заказы создаются цепочкой Promise. Отслеживание доставки работает через XMLHttpRequest.
            {user.role === 'admin' ? ' Администратор видит заказы всех пользователей.' : ''}
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleRefresh}>
          Обновить список
        </button>
      </header>

      {loading && <p className="loading">Загрузка заказов...</p>}
      {error && <div className="form-alert form-alert--error">{error}</div>}
      {!loading && orders.length === 0 && (
        <p className="muted">Заказов пока нет. Оформите заказ из карточки препарата в каталоге.</p>
      )}

      <div className="orders-list">
        {orders.map((order) => (
          <article key={order._id} className="order-card">
            <header className="order-card__head">
              <div>
                <h3>Заказ №{order._id.slice(-6)}</h3>
                <DualDate date={order.createdAt} label="Создан" />
              </div>
              <Badge color={STATUS_COLORS[order.status] || 'blue'}>
                {STATUS_LABELS[order.status] || order.status}
              </Badge>
            </header>

            <ul className="order-card__items">
              {order.items.map((item) => (
                <li key={`${order._id}-${item.medication}`}>
                  {item.name} × {item.quantity} — {formatMoney(item.price * item.quantity)}
                  {item.requiresPrescription && <Badge color="red">рецепт</Badge>}
                </li>
              ))}
            </ul>

            <div className="order-card__meta">
              <span>Сумма: <strong>{formatMoney(order.totalAmount)}</strong></span>
              <span>Получатель: {order.customerName}, {order.phone}</span>
              <span>Адрес: {order.deliveryAddress}</span>
              {user.role === 'admin' && order.user && (
                <span>Пользователь: {order.user.username} ({order.user.email})</span>
              )}
            </div>
            <div className="order-card__dates">
              <DualDate date={order.updatedAt} label="Изменён" />
            </div>

            <div className="order-card__actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => toggleTracking(order._id)}
              >
                {trackingId === order._id ? 'Скрыть отслеживание' : 'Отследить доставку'}
              </button>
              {order.status !== 'delivered' && order.status !== 'cancelled' && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => handleCancel(order)}
                  disabled={cancellingId === order._id}
                >
                  {cancellingId === order._id ? 'Отмена...' : 'Отменить заказ'}
                </button>
              )}
            </div>

            {trackingId === order._id && <OrderTrackingPanel orderId={order._id} />}
          </article>
        ))}
      </div>
    </section>
  );
}

export default OrdersPanel;
