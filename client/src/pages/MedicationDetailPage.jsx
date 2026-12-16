import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { medicationsApi, metaApi } from '../api/pharmacyApi.js';
import { CATEGORY_COLORS } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { daysUntil, formatDateOnly, formatMoney } from '../utils/date.js';
import Badge from '../components/Badge.jsx';
import DualDate from '../components/DualDate.jsx';
import MedicationForm from '../components/MedicationForm.jsx';
import Modal from '../components/Modal.jsx';
import OrderForm from '../components/OrderForm.jsx';

// Декларативная функция: просмотр информации об объекте каталога.
export function MedicationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [suppliers, setSuppliers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadMedication = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await medicationsApi.get(id);
      setItem(data.item);
    } catch (loadError) {
      setError(loadError.message || 'Препарат не найден');
      setItem(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadMedication();
  }, [loadMedication]);

  // Обновление остатка после заказа без размонтирования формы заказа.
  const refreshItem = useCallback(async () => {
    try {
      const data = await medicationsApi.get(id);
      setItem(data.item);
    } catch {
      // ignore: заказ уже создан, достаточно показать текущие данные
    }
  }, [id]);

  useEffect(() => {
    metaApi
      .suppliers()
      .then((result) => setSuppliers(result.suppliers || []))
      .catch(() => setSuppliers([]));
  }, []);

  const handleEditClick = () => setModalOpen(true);
  const handleCloseModal = () => {
    if (submitting) return;
    setModalOpen(false);
  };

  const handleSave = async (payload) => {
    setSubmitting(true);
    try {
      const data = await medicationsApi.update(item._id, payload);
      setItem(data.item);
      setModalOpen(false);
      showToast('Препарат обновлён', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(`Удалить препарат «${item.name}»?`);
    if (!confirmed) return;
    try {
      await medicationsApi.remove(item._id);
      showToast('Препарат удалён', 'success');
      navigate('/catalog');
    } catch (deleteError) {
      showToast(deleteError.message || 'Не удалось удалить препарат', 'error');
    }
  };

  if (loading) {
    return <div className="page"><p className="loading">Загрузка препарата...</p></div>;
  }

  if (error || !item) {
    return (
      <div className="page">
        <div className="form-alert form-alert--error">{error || 'Препарат не найден'}</div>
        <Link className="btn btn-secondary" to="/catalog">
          Вернуться в каталог
        </Link>
      </div>
    );
  }

  const daysLeft = daysUntil(item.expiryDate);
  const expirySoon = daysLeft !== null && daysLeft <= 30;

  return (
    <div className="page detail-page">
      <nav className="breadcrumbs" aria-label="Хлебные крошки">
        <Link to="/">Главная</Link>
        <span>/</span>
        <Link to="/catalog">Каталог</Link>
        <span>/</span>
        <span>{item.name}</span>
      </nav>

      <article className="detail-card">
        <header className="detail-card__head">
          <div>
            <span className="medication-code">{item.code}</span>
            <h1>{item.name}</h1>
            <div className="detail-badges">
              <Badge color={CATEGORY_COLORS[item.category] || 'blue'}>{item.category}</Badge>
              {item.prescriptionRequired ? (
                <Badge color="red">Отпускается по рецепту</Badge>
              ) : (
                <Badge color="green">Без рецепта</Badge>
              )}
              {item.isAvailable ? <Badge color="teal">Доступен</Badge> : <Badge color="amber">Нет в продаже</Badge>}
            </div>
          </div>
          <div className="detail-price">
            <strong>{formatMoney(item.price)}</strong>
            <span>Остаток: {item.stock} шт.</span>
          </div>
        </header>

        {user && (
          <div className="detail-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleEditClick}>
              Редактировать
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete}>
              Удалить
            </button>
          </div>
        )}

        <div className="detail-grid">
          <section>
            <h2>Описание</h2>
            <p>{item.description}</p>
          </section>
          <section>
            <h2>Инструкция по применению</h2>
            <p className="pre-line">{item.instruction}</p>
          </section>
          <section>
            <h2>Данные о препарате</h2>
            <dl className="detail-list">
              <div><dt>Производитель</dt><dd>{item.manufacturer || '—'}</dd></div>
              <div><dt>Поставщик</dt><dd>{item.supplier?.name || '—'}</dd></div>
              {item.supplier?.phone && <div><dt>Телефон поставщика</dt><dd>{item.supplier.phone}</dd></div>}
              <div>
                <dt>Срок годности</dt>
                <dd>
                  {formatDateOnly(item.expiryDate)}
                  {daysLeft !== null ? ` (${daysLeft} дн.)` : ''}
                  {expirySoon && <span className="expiry expiry--warning"> — срок истекает</span>}
                </dd>
              </div>
              <div>
                <dt>Добавлен</dt>
                <dd><DualDate date={item.createdAt} label="Дата создания" /></dd>
              </div>
              <div>
                <dt>Изменён</dt>
                <dd><DualDate date={item.updatedAt} label="Дата изменения" /></dd>
              </div>
            </dl>
          </section>
        </div>
      </article>

      <OrderForm medication={item} user={user} onOrderCreated={refreshItem} />

      {modalOpen && (
        <Modal title={`Редактирование: ${item.name}`} onClose={handleCloseModal} wide>
          <MedicationForm
            initialMedication={item}
            suppliers={suppliers}
            onSubmit={handleSave}
            onCancel={handleCloseModal}
            submitting={submitting}
          />
        </Modal>
      )}
    </div>
  );
}

export default MedicationDetailPage;
