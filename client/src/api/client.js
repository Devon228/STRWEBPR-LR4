const API_BASE = import.meta.env.VITE_API_BASE || '/api';

export class ApiError extends Error {
  constructor(message, status, errors = [], data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.data = data;
  }
}

// Единая точка входа для всех запросов к Express API.
export async function api(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const options = {
    method,
    credentials: 'include',
    headers: { ...headers },
    signal,
  };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(`${API_BASE}${path}`, options);
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  if (!response.ok) {
    throw new ApiError(
      data?.message || `Ошибка запроса (${response.status})`,
      response.status,
      data?.errors || [],
      data,
    );
  }
  return data;
}
