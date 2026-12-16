import React from 'react';
import { Link } from 'react-router-dom';
import { medicationsApi } from '../api/pharmacyApi.js';
import {
  CATEGORY_COLORS,
  EXPIRY_SOON_DAYS,
  LOW_STOCK_THRESHOLD,
} from '../constants.js';
import { daysUntil, formatMoney } from '../utils/date.js';
import Badge from './Badge.jsx';
import DualDate from './DualDate.jsx';

// Вариант 14: DrugInventory — классовый компонент управления запасами лекарств.
// Использует constructor, state, this.setState, жизненный цикл componentDidMount/componentDidUpdate.
class DrugInventory extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      items: [],
      loading: true,
      error: '',
      search: '',
      lowStockOnly: false,
      expirySoonOnly: false,
      savingId: null,
      editingStock: {},
      alertMessage: '',
      alertType: 'info',
    };
    this.alertTimer = null;
  }

  componentDidMount() {
    this.loadMedications();
  }

  componentDidUpdate(prevProps) {
    if (prevProps.refreshKey !== this.props.refreshKey) {
      this.loadMedications();
    }
  }

  componentWillUnmount() {
    if (this.alertTimer) clearTimeout(this.alertTimer);
  }

  async loadMedications() {
    this.setState({ loading: true, error: '' });
    try {
      const data = await medicationsApi.list({ limit: 100, sort: 'name', order: 'asc' });
      this.setState({ items: data.items || [], loading: false });
    } catch (error) {
      this.setState({ error: error.message || 'Не удалось загрузить запасы', loading: false });
    }
  }

  onDrugSearch = (event) => {
    this.setState({ search: event.target.value });
  };

  onInventoryAlert = (message, type = 'info') => {
    this.setState({ alertMessage: message, alertType: type });
    if (this.alertTimer) clearTimeout(this.alertTimer);
    // setTimeout: уведомление об остатках автоматически скрывается.
    this.alertTimer = setTimeout(() => {
      this.setState({ alertMessage: '' });
    }, 4500);
  };

  onExpiryTrack = () => {
    this.setState((prev) => ({ expirySoonOnly: !prev.expirySoonOnly }));
  };

  handleLowStockToggle = () => {
    this.setState((prev) => ({ lowStockOnly: !prev.lowStockOnly }));
  };

  handleResetFilters = () => {
    this.setState({ search: '', lowStockOnly: false, expirySoonOnly: false });
  };

  handleStockInput = (id, value) => {
    this.setState((prev) => ({
      editingStock: { ...prev.editingStock, [id]: value },
    }));
  };

  handleStockReset = (item) => {
    this.setState((prev) => {
      const next = { ...prev.editingStock };
      delete next[item._id];
      return { editingStock: next };
    });
  };

  handleSaveStock = async (item) => {
    const raw = this.state.editingStock[item._id];
    if (raw === undefined) {
      this.onInventoryAlert(`Остаток «${item.name}» не изменялся`, 'info');
      return;
    }
    const stock = Number(raw);
    if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
      this.onInventoryAlert('Остаток должен быть целым числом от 0 до 100000', 'error');
      return;
    }
    if (!this.props.user) {
      this.onInventoryAlert('Войдите в аккаунт, чтобы изменять запасы (только для авторизованных).', 'warning');
      return;
    }
    this.setState({ savingId: item._id });
    try {
      const data = await medicationsApi.patch(item._id, { stock });
      this.setState((prev) => {
        const nextEditing = { ...prev.editingStock };
        delete nextEditing[item._id];
        return {
          items: prev.items.map((med) => (med._id === item._id ? data.item : med)),
          editingStock: nextEditing,
          savingId: null,
        };
      });
      if (stock <= LOW_STOCK_THRESHOLD) {
        this.onInventoryAlert(`Внимание: «${item.name}» — низкий остаток (${stock} шт.)`, 'warning');
      } else if (daysUntil(item.expiryDate) <= EXPIRY_SOON_DAYS) {
        this.onInventoryAlert(`Остаток обновлён, но срок годности «${item.name}» скоро истекает`, 'warning');
      } else {
        this.onInventoryAlert(`Остаток «${item.name}» обновлён: ${stock} шт.`, 'success');
      }
    } catch (error) {
      this.setState({ savingId: null });
      this.onInventoryAlert(error.message || 'Не удалось обновить остаток', 'error');
    }
  };

  handleStockFormSubmit = (event, item) => {
    event.preventDefault();
    this.handleSaveStock(item);
  };

  render() {
    const {
      items,
      loading,
      error,
      search,
      lowStockOnly,
      expirySoonOnly,
      savingId,
      editingStock,
      alertMessage,
      alertType,
    } = this.state;

    const normalizedSearch = search.trim().toLowerCase();
    const filtered = items.filter((item) => {
      const matchesSearch =
        !normalizedSearch ||
        item.name.toLowerCase().includes(normalizedSearch) ||
        item.code.toLowerCase().includes(normalizedSearch);
      const matchesLow = !lowStockOnly || item.stock <= LOW_STOCK_THRESHOLD;
      const days = daysUntil(item.expiryDate);
      const matchesExpiry = !expirySoonOnly || (days !== null && days <= EXPIRY_SOON_DAYS);
      return matchesSearch && matchesLow && matchesExpiry;
    });
    const lowCount = items.filter((item) => item.stock <= LOW_STOCK_THRESHOLD).length;
    const expiryCount = items.filter((item) => {
      const days = daysUntil(item.expiryDate);
      return days !== null && days <= EXPIRY_SOON_DAYS;
    }).length;

    return (
      <section className="inventory" aria-labelledby="drug-inventory-title">
        <header className="section-head">
          <div>
            <h2 id="drug-inventory-title">DrugInventory — управление запасами</h2>
            <p className="muted">
              Классовый компонент: отслеживание остатков и сроков годности, обновление через <code>PATCH /api/medications/:id</code>.
            </p>
          </div>
          <div className="inventory-summary">
            <Badge color="amber">Низкий остаток: {lowCount}</Badge>
            <Badge color="red">Срок истекает: {expiryCount}</Badge>
          </div>
        </header>

        {!this.props.user && (
          <div className="form-alert form-alert--warning">
            Просмотр запасов доступен всем. Чтобы изменять остатки, <Link to="/login">войдите в аккаунт</Link>.
          </div>
        )}

        <div className="inventory-toolbar">
          <label className="form-field inventory-search">
            <span>Поиск по названию или коду</span>
            <input
              type="search"
              value={search}
              onChange={this.onDrugSearch}
              placeholder="Например, Парацетамол или MED-001"
            />
          </label>
          <div className="inventory-filters">
            <button
              type="button"
              className={`btn btn-sm ${lowStockOnly ? 'btn-warning' : 'btn-ghost'}`}
              onClick={this.handleLowStockToggle}
              aria-pressed={lowStockOnly}
            >
              Мало на складе (≤ {LOW_STOCK_THRESHOLD})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${expirySoonOnly ? 'btn-danger' : 'btn-ghost'}`}
              onClick={this.onExpiryTrack}
              aria-pressed={expirySoonOnly}
            >
              Срок истекает (≤ {EXPIRY_SOON_DAYS} дн.)
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={this.handleResetFilters}>
              Сбросить фильтры
            </button>
          </div>
        </div>

        {alertMessage && (
          <div className={`inventory-alert inventory-alert--${alertType}`} role="status">
            {alertMessage}
          </div>
        )}

        {loading && <p className="loading">Загрузка запасов...</p>}
        {error && <div className="form-alert form-alert--error">{error}</div>}

        {!loading && !error && (
          <div className="table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Препарат</th>
                  <th>Категория</th>
                  <th>Цена</th>
                  <th>Остаток</th>
                  <th>Срок годности</th>
                  <th>Дата изменения</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="table-empty">
                      Ничего не найдено
                    </td>
                  </tr>
                )}
                {filtered.map((item) => {
                  const days = daysUntil(item.expiryDate);
                  const expirySoon = days !== null && days <= EXPIRY_SOON_DAYS;
                  const low = item.stock <= LOW_STOCK_THRESHOLD;
                  const currentValue = editingStock[item._id] ?? String(item.stock);
                  const isDirty = editingStock[item._id] !== undefined;
                  return (
                    <tr key={item._id} className={low ? 'row-low-stock' : ''}>
                      <td>
                        <Link to={`/catalog/${item._id}`} className="table-link">
                          {item.name}
                        </Link>
                        <div className="muted small">
                          {item.code}
                          {item.prescriptionRequired ? ' · по рецепту' : ''}
                        </div>
                      </td>
                      <td>
                        <Badge color={CATEGORY_COLORS[item.category] || 'blue'}>{item.category}</Badge>
                      </td>
                      <td>{formatMoney(item.price)}</td>
                      <td>
                        <form
                          className="stock-form"
                          onSubmit={(event) => this.handleStockFormSubmit(event, item)}
                        >
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={currentValue}
                            onChange={(event) => this.handleStockInput(item._id, event.target.value)}
                            aria-label={`Остаток ${item.name}`}
                          />
                          <button
                            type="submit"
                            className="btn btn-primary btn-xs"
                            disabled={savingId === item._id}
                          >
                            {savingId === item._id ? '...' : 'Сохранить'}
                          </button>
                          {isDirty && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              onClick={() => this.handleStockReset(item)}
                            >
                              Отмена
                            </button>
                          )}
                        </form>
                        {low && <span className="stock-warning">Низкий остаток</span>}
                      </td>
                      <td>
                        <span className={expirySoon ? 'expiry expiry--warning' : 'expiry'}>
                          {new Date(item.expiryDate).toLocaleDateString('ru-RU')}
                          {days !== null ? ` (${days} дн.)` : ''}
                        </span>
                      </td>
                      <td>
                        <DualDate date={item.updatedAt} label="Изменён" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  }
}

export default DrugInventory;
