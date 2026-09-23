const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const apiOrigin = API_URL || undefined;

/** Turns a stored image path ("/uploads/...") into a URL the browser can load. */
export const assetUrl = (path) => {
  if (!path) return null;
  // Absolute URLs and in-browser previews (blob:, data:) are used as they are.
  return /^(https?:\/\/|blob:|data:)/.test(path) ? path : `${API_URL}${path}`;
};

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

let authToken = null;
let onUnauthorized = null;

export const setAuthToken = (token) => {
  authToken = token;
};

export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

const buildUrl = (path, query) => {
  const url = `${API_URL}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
};

/**
 * Calls the API and returns parsed JSON, or throws ApiError with the server's message.
 * `body` may be a plain object (sent as JSON) or FormData (sent as multipart).
 */
export async function api(path, { method = 'GET', body, query, signal } = {}) {
  const headers = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(buildUrl(path, query), { method, headers, body: payload, signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && authToken && onUnauthorized) onUnauthorized();
    throw new ApiError(data?.message || `Request failed (${response.status})`, response.status, data?.details);
  }
  return data;
}
