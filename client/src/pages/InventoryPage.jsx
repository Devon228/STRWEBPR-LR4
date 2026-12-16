import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import AdminUsersPanel from '../components/AdminUsersPanel.jsx';
import DrugInventory from '../components/DrugInventory.jsx';
import OrdersPanel from '../components/OrdersPanel.jsx';

// Декларативная функция: страница запасов, заказов и администрирования.
export function InventoryPage() {
  const { user, isAdmin } = useAuth();

  return (
    <div className="page inventory-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Аптека</span>
          <h1>Запасы и заказы</h1>
          <p className="muted">Остатки лекарств, заказы и статус доставки.</p>
        </div>
      </header>

      <DrugInventory user={user} />

      {user ? (
        <OrdersPanel user={user} />
      ) : (
        <section className="section-block">
          <h2>Мои заказы</h2>
          <div className="form-alert form-alert--warning">
            Войдите, чтобы видеть и оформлять заказы. <Link to="/login">Войти</Link>
          </div>
        </section>
      )}

      {isAdmin && <AdminUsersPanel />}
    </div>
  );
}

export default InventoryPage;
