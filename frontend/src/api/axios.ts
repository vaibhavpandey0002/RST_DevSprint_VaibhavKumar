import axios from 'axios';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../utils/errors';

export const TOKEN_STORAGE_KEY = 'examsphere_token';
export const USER_STORAGE_KEY = 'examsphere_user';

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
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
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

    if (status === 401 && !requestUrl.includes('/auth/login')) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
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
