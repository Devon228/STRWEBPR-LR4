import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { medicationsApi, metaApi } from '../api/pharmacyApi.js';
import { CATEGORIES } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import MedicationCard from '../components/MedicationCard.jsx';
import MedicationForm from '../components/MedicationForm.jsx';
import Modal from '../components/Modal.jsx';

// Декларативная функция: страница каталога с поиском, сортировкой и CRUD.
export function CatalogPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const debouncedSearch = useDebounce(searchInput, 350);
  const [sort, setSort] = useState('name');
  const [order, setOrder] = useState('asc');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState({ items: [], total: 0, pages: 1, limit: 12 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [suppliers, setSuppliers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchMedications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await medicationsApi.list({
        search: debouncedSearch,
        sort,
        order,
        category,
        page,
        limit: 12,
      });
      setData(result);
    } catch (loadError) {
      setError(loadError.message || 'Не удалось загрузить каталог');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, sort, order, category, page]);

  useEffect(() => {
    fetchMedications();
  }, [fetchMedications]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sort, order, category]);

  useEffect(() => {
    metaApi
      .suppliers()
      .then((result) => setSuppliers(result.suppliers || []))
      .catch(() => setSuppliers([]));
  }, []);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchInput.trim()) count += 1;
    if (category) count += 1;
    if (sort !== 'name' || order !== 'asc') count += 1;
    return count;
  }, [searchInput, category, sort, order]);

  const handleSearchChange = (event) => setSearchInput(event.target.value);

  const handleSearchKeyDown = (event) => {
    if (event.key === 'Escape') {
      setSearchInput('');
    }
  };

  const handleSearchFocus = () => setSearchFocused(true);
  const handleSearchBlur = () => setSearchFocused(false);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setPage(1);
    fetchMedications();
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setCategory('');
    setSort('name');
    setOrder('asc');
    setPage(1);
  };

  const handleSortChange = (event) => setSort(event.target.value);
  const handleOrderChange = (event) => setOrder(event.target.value);

  const handleCategoryClick = (value) => {
    setCategory((prev) => (prev === value ? '' : value));
  };

  const handlePageChange = (nextPage) => setPage(nextPage);

  const handleAddClick = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const handleEditMedication = (medication) => {
    setEditing(medication);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    if (submitting) return;
    setModalOpen(false);
    setEditing(null);
  };

  const handleSaveMedication = async (payload) => {
    setSubmitting(true);
    try {
      if (editing) {
        await medicationsApi.update(editing._id, payload);
        showToast('Препарат обновлён', 'success');
      } else {
        await medicationsApi.create(payload);
        showToast('Препарат добавлен в каталог', 'success');
      }
      setModalOpen(false);
      setEditing(null);
      await fetchMedications();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMedication = async (medication) => {
    const confirmed = window.confirm(`Удалить препарат «${medication.name}» (${medication.code})?`);
    if (!confirmed) return;
    try {
      await medicationsApi.remove(medication._id);
      showToast('Препарат удалён', 'success');
      await fetchMedications();
    } catch (deleteError) {
      showToast(deleteError.message || 'Не удалось удалить препарат', 'error');
    }
  };

  const handleOrderMedication = (medication) => {
    navigate(`/catalog/${medication._id}`);
  };

  return (
    <div className="page catalog-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Каталог</span>
          <h1>Лекарства и медикаменты</h1>
          <p className="muted">
            Поиск и сортировка выполняются на сервере (Express + MongoDB). Гостю доступен просмотр;
            добавление, изменение и удаление — авторизованным пользователям.
          </p>
        </div>
        {user ? (
          <button type="button" className="btn btn-primary" onClick={handleAddClick}>
            + Добавить препарат
          </button>
        ) : (
          <Link className="btn btn-primary" to="/login">
            Войти для CRUD
          </Link>
        )}
      </header>

      {!user && (
        <div className="form-alert form-alert--warning">
          Вы просматриваете каталог как гость: доступны просмотр, поиск и сортировка.
          Создание, редактирование и удаление препаратов отключены до входа.
        </div>
      )}

      <form className="catalog-toolbar" onSubmit={handleSearchSubmit} onReset={handleResetFilters}>
        <div className="form-field catalog-search">
          <label htmlFor="catalog-search-input">Поиск по названию, коду или описанию</label>
          <div className={`search-box ${searchFocused ? 'search-box--focused' : ''}`.trim()}>
            <input
              id="catalog-search-input"
              type="search"
              value={searchInput}
              onChange={handleSearchChange}
              onKeyDown={handleSearchKeyDown}
              onFocus={handleSearchFocus}
              onBlur={handleSearchBlur}
              placeholder="Например, Парацетамол или MED-001"
              maxLength={100}
            />
            {searchInput && (
              <button
                type="button"
                className="search-clear"
                aria-label="Очистить поиск"
                onClick={() => setSearchInput('')}
              >
                ×
              </button>
            )}
          </div>
          <small className="muted">Esc — очистить строку поиска, поиск выполняется с задержкой 350 мс</small>
        </div>

        <div className="form-field">
          <label htmlFor="catalog-sort">Сортировка</label>
          <select id="catalog-sort" value={sort} onChange={handleSortChange}>
            <option value="name">По названию</option>
            <option value="price">По цене</option>
            <option value="stock">По остатку</option>
            <option value="expiryDate">По сроку годности</option>
            <option value="createdAt">По дате добавления</option>
            <option value="updatedAt">По дате изменения</option>
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="catalog-order">Направление</label>
          <select id="catalog-order" value={order} onChange={handleOrderChange}>
            <option value="asc">По возрастанию</option>
            <option value="desc">По убыванию</option>
          </select>
        </div>

        <div className="catalog-toolbar__buttons">
          <button type="submit" className="btn btn-primary btn-sm">
            Найти
          </button>
          <button type="reset" className="btn btn-ghost btn-sm">
            Сбросить ({activeFiltersCount})
          </button>
        </div>
      </form>

      <div className="category-chips" role="group" aria-label="Фильтр по категориям">
        <button
          type="button"
          className={`chip ${category === '' ? 'chip--active' : ''}`.trim()}
          onClick={() => handleCategoryClick('')}
        >
          Все категории
        </button>
        {CATEGORIES.map((item) => (
          <button
            key={item}
            type="button"
            className={`chip ${category === item ? 'chip--active' : ''}`.trim()}
            onClick={() => handleCategoryClick(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="catalog-summary">
        <span>
          Найдено препаратов: <strong>{data.total}</strong>
          {data.pages > 1 ? ` · страница ${data.page} из ${data.pages}` : ''}
        </span>
        {loading && <span className="loading">Обновление...</span>}
      </div>

      {error && <div className="form-alert form-alert--error">{error}</div>}

      {!loading && !error && data.items.length === 0 && (
        <div className="empty-state">
          <p>По вашему запросу ничего не найдено.</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetFilters}>
            Сбросить фильтры
          </button>
        </div>
      )}

      <div className="medication-grid">
        {data.items.map((medication) => (
          <MedicationCard
            key={medication._id}
            medication={medication}
            canManage={Boolean(user)}
            onEdit={handleEditMedication}
            onDelete={handleDeleteMedication}
            onOrder={handleOrderMedication}
          />
        ))}
      </div>

      {data.pages > 1 && (
        <nav className="pagination" aria-label="Постраничная навигация">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={page <= 1}
            onClick={() => handlePageChange(page - 1)}
          >
            Назад
          </button>
          {Array.from({ length: data.pages }, (_, index) => index + 1).map((pageNumber) => (
            <button
              key={pageNumber}
              type="button"
              className={`btn btn-sm ${pageNumber === page ? 'btn-primary' : 'btn-ghost'}`.trim()}
              onClick={() => handlePageChange(pageNumber)}
            >
              {pageNumber}
            </button>
          ))}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={page >= data.pages}
            onClick={() => handlePageChange(page + 1)}
          >
            Вперёд
          </button>
        </nav>
      )}

      {modalOpen && (
        <Modal
          title={editing ? `Редактирование: ${editing.name}` : 'Новый препарат'}
          onClose={handleCloseModal}
          wide
        >
          <MedicationForm
            initialMedication={editing}
            suppliers={suppliers}
            onSubmit={handleSaveMedication}
            onCancel={handleCloseModal}
            submitting={submitting}
          />
        </Modal>
      )}
    </div>
  );
}

export default CatalogPage;
