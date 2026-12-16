import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoney } from '../utils/date.js';
import { placeOrderChain } from '../services/orderChain.js';
import OrderTrackingPanel from './OrderTrackingPanel.jsx';

const prescriptionPattern = /(рецепт|врач|доктор|назначен|амоксициллин|азитромицин|эналаприл|каптоприл)/i;

// Форма заказа: обработчик onOrderPlace запускает цепочку Promise.
export function OrderForm({ medication, user = null, onOrderCreated = () => {} }) {
  const { showToast } = useToast();
  const [quantity, setQuantity] = useState('1');
  const [customerName, setCustomerName] = useState(user?.fullName || user?.username || '');
  const [phone, setPhone] = useState('+375 (29) 123-45-67');
  const [deliveryAddress, setDeliveryAddress] = useState('г. Минск, пр-т Независимости, 10');
  const [prescriptionText, setPrescriptionText] = useState(
    medication?.prescriptionRequired
      ? 'Рецепт № 12345. Врач: Иванова И.И. Назначено: Амоксициллин 500 мг по 1 капсуле 3 раза в день 7 дней.'
      : '',
  );
  const [errors, setErrors] = useState({});
  const [orderError, setOrderError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [steps, setSteps] = useState([]);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [reminderVisible, setReminderVisible] = useState(false);

  useEffect(() => {
    setCreatedOrder(null);
    setSteps([]);
    setOrderError('');
    setErrors({});
    setQuantity('1');
    setPrescriptionText(
      medication?.prescriptionRequired
        ? 'Рецепт № 12345. Врач: Иванова И.И. Назначено: Амоксициллин 500 мг по 1 капсуле 3 раза в день 7 дней.'
        : '',
    );
  }, [medication?._id, medication?.prescriptionRequired]);

  // setTimeout: автоматическое напоминание о рецепте для рецептурных препаратов.
  useEffect(() => {
    if (!medication?.prescriptionRequired) {
      setReminderVisible(false);
      return undefined;
    }
    const showTimer = setTimeout(() => setReminderVisible(true), 1500);
    const hideTimer = setTimeout(() => setReminderVisible(false), 9000);
    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, [medication?._id, medication?.prescriptionRequired]);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName || user.username || '');
    }
  }, [user]);

  const total = (Number(quantity) || 0) * (Number(medication?.price) || 0);

  const validate = () => {
    const validation = {};
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      validation.quantity = 'Количество должно быть целым числом не меньше 1';
    } else if (medication && qty > medication.stock) {
      validation.quantity = `На складе доступно только ${medication.stock} шт.`;
    }
    if (customerName.trim().length < 2) validation.customerName = 'Укажите имя (минимум 2 символа)';
    if (!/^\+?[0-9\s()-]{7,22}$/.test(phone.trim())) validation.phone = 'Телефон: например +375 (29) 123-45-67';
    if (deliveryAddress.trim().length < 5) validation.deliveryAddress = 'Адрес должен быть не короче 5 символов';
    if (medication?.prescriptionRequired) {
      if (prescriptionText.trim().length < 10) {
        validation.prescriptionText = 'Текст рецепта должен быть не короче 10 символов';
      } else if (!prescriptionPattern.test(prescriptionText)) {
        validation.prescriptionText = 'Укажите слово «Рецепт», врача и назначенный препарат';
      }
    }
    return validation;
  };

  const onOrderPlace = async (event) => {
    event.preventDefault();
    setOrderError('');
    if (!user) {
      setOrderError('Войдите в аккаунт, чтобы оформить заказ.');
      return;
    }
    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    setSteps([]);
    setCreatedOrder(null);
    try {
      const order = await placeOrderChain({
        medication,
        quantity: Number(quantity),
        customerName: customerName.trim(),
        phone: phone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        prescriptionText: prescriptionText.trim(),
        onStep: (step) => {
          setSteps((prev) => [...prev.filter((item) => item.key !== step.key), step]);
        },
      });
      setCreatedOrder(order);
      showToast(`Заказ ${order._id.slice(-6)} оформлен`, 'success');
      onOrderCreated(order);
    } catch (error) {
      setOrderError(error.message || 'Не удалось оформить заказ');
      setSteps((prev) => prev.map((step) => (step.status === 'active' ? { ...step, status: 'error' } : step)));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="order-form-card" aria-labelledby="order-form-title">
      <header className="section-head">
        <div>
          <h2 id="order-form-title">Оформление заказа</h2>
          <p className="muted">
            {medication?.prescriptionRequired
              ? 'Рецептурный препарат: цепочка Promise проверит рецепт, зарезервирует препарат и уведомит врача.'
              : 'Безрецептурный препарат: резервируем на складе и создаём заказ.'}
          </p>
        </div>
        <strong className="order-total">{formatMoney(total)}</strong>
      </header>

      {reminderVisible && (
        <div className="form-alert form-alert--warning" role="status">
          Напоминание (setTimeout): «{medication.name}» отпускается по рецепту — потребуется проверка рецепта.
        </div>
      )}

      {!user && (
        <div className="form-alert form-alert--warning">
          Чтобы оформить заказ, <Link to="/login">войдите в аккаунт</Link>.
        </div>
      )}

      <form className="order-form" onSubmit={onOrderPlace} noValidate>
        <div className="form-grid">
          <label className="form-field">
            <span>Количество *</span>
            <input
              type="number"
              min="1"
              max={medication?.stock || 1}
              step="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              disabled={!medication?.isAvailable}
            />
            {errors.quantity && <small className="field-error">{errors.quantity}</small>}
          </label>
          <label className="form-field">
            <span>Имя покупателя *</span>
            <input
              type="text"
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              maxLength={100}
              placeholder="Как к вам обращаться"
            />
            {errors.customerName && <small className="field-error">{errors.customerName}</small>}
          </label>
          <label className="form-field">
            <span>Телефон *</span>
            <input
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+375 (29) 123-45-67"
            />
            {errors.phone && <small className="field-error">{errors.phone}</small>}
          </label>
          <label className="form-field">
            <span>Адрес доставки *</span>
            <input
              type="text"
              value={deliveryAddress}
              onChange={(event) => setDeliveryAddress(event.target.value)}
              maxLength={255}
              placeholder="г. Минск, ул. ..."
            />
            {errors.deliveryAddress && <small className="field-error">{errors.deliveryAddress}</small>}
          </label>
          {medication?.prescriptionRequired && (
            <label className="form-field form-field--wide">
              <span>Текст рецепта *</span>
              <textarea
                rows={3}
                value={prescriptionText}
                onChange={(event) => setPrescriptionText(event.target.value)}
                maxLength={2000}
                placeholder="Рецепт № ... Врач: ... Назначено: ..."
              />
              {errors.prescriptionText && <small className="field-error">{errors.prescriptionText}</small>}
            </label>
          )}
        </div>

        {orderError && <div className="form-alert form-alert--error">{orderError}</div>}

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || !user || medication?.stock < 1 || medication?.isAvailable === false}
          >
            {submitting ? 'Оформляем заказ...' : 'Оформить заказ'}
          </button>
        </div>
      </form>

      {steps.length > 0 && (
        <ol className="order-steps">
          {steps.map((step) => (
            <li key={step.key} className={`order-step order-step--${step.status}`}>
              <span className="order-step__marker" />
              {step.label}
            </li>
          ))}
        </ol>
      )}

      {createdOrder && (
        <div className="order-success">
          <h3>Заказ №{createdOrder._id.slice(-6)} создан</h3>
          <p className="muted">
            Сумма: {formatMoney(createdOrder.totalAmount)} · Статус:{' '}
            {createdOrder.status === 'doctor_notified' ? 'врач уведомлён' : 'зарезервирован'}
          </p>
          <OrderTrackingPanel orderId={createdOrder._id} />
        </div>
      )}
    </section>
  );
}

export default OrderForm;
