import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORY_COLORS, EXPIRY_SOON_DAYS, LOW_STOCK_THRESHOLD } from '../constants.js';
import { daysUntil, formatMoney } from '../utils/date.js';
import Badge from './Badge.jsx';
import DualDate from './DualDate.jsx';

// Стрелочный функциональный компонент для презентационных карточек каталога.
export const MedicationCard = ({
  medication,
  onEdit,
  onDelete,
  onOrder,
  canManage = false,
  compact = false,
}) => {
  const [hovered, setHovered] = useState(false);

  if (!medication) return null;

  const daysLeft = daysUntil(medication.expiryDate);
  const expirySoon = daysLeft !== null && daysLeft <= EXPIRY_SOON_DAYS;
  const lowStock = medication.stock <= LOW_STOCK_THRESHOLD;

  const handleMouseEnter = () => setHovered(true);
  const handleMouseLeave = () => setHovered(false);

  return (
    <article
      className={`medication-card ${hovered ? 'is-hovered' : ''} ${compact ? 'medication-card--compact' : ''}`.trim()}
      data-category={medication.category}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <header className="medication-card__head">
        <div>
          <span className="medication-code">{medication.code}</span>
          <h3 className="medication-name">{medication.name}</h3>
        </div>
        <Badge color={CATEGORY_COLORS[medication.category] || 'blue'}>{medication.category}</Badge>
      </header>

      {!compact && <p className="medication-description">{medication.description}</p>}

      <div className="medication-meta">
        <span className="medication-price">{formatMoney(medication.price)}</span>
        <span className={lowStock ? 'stock stock--low' : 'stock stock--ok'}>
          Остаток: {medication.stock} шт.
        </span>
        {medication.prescriptionRequired ? (
          <Badge color="red">По рецепту</Badge>
        ) : (
          <Badge color="green">Без рецепта</Badge>
        )}
      </div>

      <div className="medication-dates">
        <DualDate date={medication.createdAt} label="Добавлен" />
        <DualDate date={medication.updatedAt} label="Изменён" />
      </div>

      {daysLeft !== null && (
        <p className={expirySoon ? 'expiry expiry--warning' : 'expiry'}>
          {daysLeft < 0
            ? 'Срок годности истёк'
            : `Срок годности: ${daysLeft} дн. (${new Date(medication.expiryDate).toLocaleDateString('ru-RU')})`}
        </p>
      )}

      <div className="medication-actions">
        <Link className="btn btn-primary btn-sm" to={`/catalog/${medication._id}`}>
          Подробнее
        </Link>
        {medication.prescriptionRequired && onOrder && (
          <button type="button" className="btn btn-accent btn-sm" onClick={() => onOrder(medication)}>
            Оформить заказ
          </button>
        )}
        {canManage && (
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onEdit?.(medication)}
            >
              Редактировать
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onDelete?.(medication)}
            >
              Удалить
            </button>
          </>
        )}
      </div>
    </article>
  );
};

export default MedicationCard;
