import axios from 'axios';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../utils/errors';

export const TOKEN_STORAGE_KEY = 'examsphere_token';
export const USER_STORAGE_KEY = 'examsphere_user';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUserRaw(): string | null {
  return localStorage.getItem(USER_STORAGE_KEY) || sessionStorage.getItem(USER_STORAGE_KEY);
}

export function saveAuthStorage(token: string, userJson: string, rememberMe: boolean) {
  clearAuthStorage();
  const storage = rememberMe ? localStorage : sessionStorage;
  storage.setItem(TOKEN_STORAGE_KEY, token);
  storage.setItem(USER_STORAGE_KEY, userJson);
}

export function clearAuthStorage() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
}

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const api = axios.create({
  baseURL: `${baseURL.replace(/\/$/, '')}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

let onUnauthorizedCallback: (() => void) | null = null;
export function registerUnauthorizedHandler(handler: () => void) {
  onUnauthorizedCallback = handler;
}

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl: string = error.config?.url ?? '';

    if (status === 401 && !requestUrl.includes('/auth/login') && !requestUrl.includes('/auth/register')) {
      clearAuthStorage();
      if (onUnauthorizedCallback) {
        onUnauthorizedCallback();
      }
      toast.error('Your session has expired. Please sign in again.', { id: 'session-expired' });
    } else if (status && status >= 500) {
      toast.error(getApiErrorMessage(error, 'Server error occurred.'));
    }

    return Promise.reject(error);
  }
);
