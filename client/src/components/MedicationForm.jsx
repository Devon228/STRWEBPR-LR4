import { useEffect, useState } from 'react';
import { CATEGORIES } from '../constants.js';
import { ApiError } from '../api/client.js';

function toDateInputValue(dateValue) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

const EMPTY_VALUES = {
  code: '',
  name: '',
  category: CATEGORIES[0],
  price: '',
  stock: '',
  expiryDate: '',
  manufacturer: '',
  supplier: '',
  prescriptionRequired: false,
  isAvailable: true,
  description: '',
  instruction: '',
};

export function validateMedicationForm(values) {
  const errors = {};
  const code = String(values.code || '').trim().toUpperCase();
  if (!/^MED-\d{3}$/.test(code)) {
    errors.code = 'Код должен иметь формат MED-001 (MED- и три цифры)';
  }
  const name = String(values.name || '').trim();
  if (name.length < 2 || name.length > 120) {
    errors.name = 'Название должно быть от 2 до 120 символов';
  }
  if (!CATEGORIES.includes(values.category)) {
    errors.category = 'Выберите категорию из списка';
  }
  const price = Number(values.price);
  if (!Number.isFinite(price) || price < 0.01 || price > 100000) {
    errors.price = 'Цена должна быть числом от 0.01 до 100000';
  }
  const stock = Number(values.stock);
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
    errors.stock = 'Остаток должен быть целым числом от 0 до 100000';
  }
  if (!values.expiryDate) {
    errors.expiryDate = 'Укажите срок годности';
  } else {
    const expiry = new Date(values.expiryDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (Number.isNaN(expiry.getTime())) {
      errors.expiryDate = 'Некорректная дата';
    } else if (expiry < today) {
      errors.expiryDate = 'Срок годности не может быть в прошлом';
    }
  }
  if (String(values.description || '').trim().length < 10) {
    errors.description = 'Описание должно быть не короче 10 символов';
  }
  if (String(values.instruction || '').trim().length < 10) {
    errors.instruction = 'Инструкция должна быть не короче 10 символов';
  }
  if (values.manufacturer && String(values.manufacturer).trim().length > 120) {
    errors.manufacturer = 'Название производителя слишком длинное';
  }
  return errors;
}

// Функциональный компонент с декларативной функцией — форма добавления/редактирования препарата.
export function MedicationForm({
  initialMedication = null,
  suppliers = [],
  onSubmit,
  onCancel = () => {},
  submitting = false,
}) {
  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    if (initialMedication) {
      setValues({
        code: initialMedication.code || '',
        name: initialMedication.name || '',
        category: initialMedication.category || CATEGORIES[0],
        price: initialMedication.price ?? '',
        stock: initialMedication.stock ?? '',
        expiryDate: toDateInputValue(initialMedication.expiryDate),
        manufacturer: initialMedication.manufacturer || '',
        supplier: initialMedication.supplier?._id || initialMedication.supplier || '',
        prescriptionRequired: Boolean(initialMedication.prescriptionRequired),
        isAvailable: initialMedication.isAvailable !== false,
        description: initialMedication.description || '',
        instruction: initialMedication.instruction || '',
      });
    } else {
      setValues(EMPTY_VALUES);
    }
    setErrors({});
    setServerError('');
  }, [initialMedication]);

  const handleChange = (event) => {
    const { name, type, value, checked } = event.target;
    const nextValue = type === 'checkbox' ? checked : value;
    setValues((prev) => ({ ...prev, [name]: nextValue }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleBlur = (event) => {
    const { name } = event.target;
    const validation = validateMedicationForm(values);
    setErrors((prev) => ({ ...prev, [name]: validation[name] }));
  };

  const handleReset = (event) => {
    event.preventDefault();
    if (initialMedication) {
      setValues({
        code: initialMedication.code || '',
        name: initialMedication.name || '',
        category: initialMedication.category || CATEGORIES[0],
        price: initialMedication.price ?? '',
        stock: initialMedication.stock ?? '',
        expiryDate: toDateInputValue(initialMedication.expiryDate),
        manufacturer: initialMedication.manufacturer || '',
        supplier: initialMedication.supplier?._id || initialMedication.supplier || '',
        prescriptionRequired: Boolean(initialMedication.prescriptionRequired),
        isAvailable: initialMedication.isAvailable !== false,
        description: initialMedication.description || '',
        instruction: initialMedication.instruction || '',
      });
    } else {
      setValues(EMPTY_VALUES);
    }
    setErrors({});
    setServerError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    const validation = validateMedicationForm(values);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    const payload = {
      code: values.code.trim().toUpperCase(),
      name: values.name.trim(),
      category: values.category,
      price: Number(values.price),
      stock: Number(values.stock),
      expiryDate: new Date(`${values.expiryDate}T00:00:00.000Z`).toISOString(),
      manufacturer: values.manufacturer.trim(),
      supplier: values.supplier || null,
      prescriptionRequired: Boolean(values.prescriptionRequired),
      isAvailable: Boolean(values.isAvailable),
      description: values.description.trim(),
      instruction: values.instruction.trim(),
    };

    try {
      await onSubmit(payload);
    } catch (error) {
      if (error instanceof ApiError && error.errors?.length) {
        const mapped = {};
        error.errors.forEach((item) => {
          mapped[item.field] = item.message;
        });
        setErrors(mapped);
        setServerError(error.message);
      } else {
        setServerError(error.message || 'Не удалось сохранить препарат');
      }
    }
  };

  return (
    <form className="medication-form" onSubmit={handleSubmit} onReset={handleReset} noValidate>
      {serverError && <div className="form-alert form-alert--error">{serverError}</div>}
      <div className="form-grid">
        <label className="form-field">
          <span>Код *</span>
          <input
            type="text"
            name="code"
            value={values.code}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder="MED-013"
            maxLength={32}
            required
          />
          {errors.code && <small className="field-error">{errors.code}</small>}
        </label>

        <label className="form-field">
          <span>Название *</span>
          <input
            type="text"
            name="name"
            value={values.name}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder="Название препарата"
            maxLength={120}
            required
          />
          {errors.name && <small className="field-error">{errors.name}</small>}
        </label>

        <label className="form-field">
          <span>Категория *</span>
          <select name="category" value={values.category} onChange={handleChange} onBlur={handleBlur}>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          {errors.category && <small className="field-error">{errors.category}</small>}
        </label>

        <label className="form-field">
          <span>Цена, BYN *</span>
          <input
            type="number"
            name="price"
            value={values.price}
            onChange={handleChange}
            onBlur={handleBlur}
            min="0.01"
            max="100000"
            step="0.01"
            required
          />
          {errors.price && <small className="field-error">{errors.price}</small>}
        </label>

        <label className="form-field">
          <span>Остаток, шт. *</span>
          <input
            type="number"
            name="stock"
            value={values.stock}
            onChange={handleChange}
            onBlur={handleBlur}
            min="0"
            max="100000"
            step="1"
            required
          />
          {errors.stock && <small className="field-error">{errors.stock}</small>}
        </label>

        <label className="form-field">
          <span>Срок годности *</span>
          <input
            type="date"
            name="expiryDate"
            value={values.expiryDate}
            onChange={handleChange}
            onBlur={handleBlur}
            required
          />
          {errors.expiryDate && <small className="field-error">{errors.expiryDate}</small>}
        </label>

        <label className="form-field">
          <span>Производитель</span>
          <input
            type="text"
            name="manufacturer"
            value={values.manufacturer}
            onChange={handleChange}
            onBlur={handleBlur}
            maxLength={120}
            placeholder="Например, Фармстандарт"
          />
          {errors.manufacturer && <small className="field-error">{errors.manufacturer}</small>}
        </label>

        <label className="form-field">
          <span>Поставщик</span>
          <select name="supplier" value={values.supplier} onChange={handleChange}>
            <option value="">Не выбран</option>
            {suppliers.map((supplier) => (
              <option key={supplier._id} value={supplier._id}>
                {supplier.name}
              </option>
            ))}
          </select>
        </label>

        <label className="form-field form-field--wide">
          <span>Описание *</span>
          <textarea
            name="description"
            rows={3}
            value={values.description}
            onChange={handleChange}
            onBlur={handleBlur}
            maxLength={2000}
            required
          />
          {errors.description && <small className="field-error">{errors.description}</small>}
        </label>

        <label className="form-field form-field--wide">
          <span>Инструкция *</span>
          <textarea
            name="instruction"
            rows={3}
            value={values.instruction}
            onChange={handleChange}
            onBlur={handleBlur}
            maxLength={3000}
            required
          />
          {errors.instruction && <small className="field-error">{errors.instruction}</small>}
        </label>
      </div>

      <div className="form-checks">
        <label className="checkbox-field">
          <input
            type="checkbox"
            name="prescriptionRequired"
            checked={values.prescriptionRequired}
            onChange={handleChange}
          />
          <span>Отпускается по рецепту</span>
        </label>
        <label className="checkbox-field">
          <input
            type="checkbox"
            name="isAvailable"
            checked={values.isAvailable}
            onChange={handleChange}
          />
          <span>Доступен к заказу</span>
        </label>
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Сохранение...' : initialMedication ? 'Сохранить изменения' : 'Добавить препарат'}
        </button>
        <button type="reset" className="btn btn-ghost">
          Сбросить
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Отмена
        </button>
      </div>
    </form>
  );
}

export default MedicationForm;
