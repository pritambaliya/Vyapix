import axios from 'axios';

const ADMIN_API_BASE_URL = import.meta.env.VITE_ADMIN_API_URL || '/api';

const api = axios.create({
  baseURL: ADMIN_API_BASE_URL,
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    } else if (config.data && typeof config.data === 'object') {
      config.headers['Content-Type'] = 'application/json';
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const reqUrl = String(error.config?.url || '');

    if (status === 401 && !reqUrl.includes('/admin/auth/login') && !reqUrl.includes('/admin/auth/me')) {
      window.dispatchEvent(new CustomEvent('vyapix-admin-unauthorized'));
    }

    let message = 'An unexpected error occurred. Please try again.';
    if (error.response) {
      message =
        error.response.data?.message ||
        `Server error: ${error.response.statusText || error.response.status}`;
    } else if (error.request) {
      message = 'Unable to connect to Vyapix Admin API server.';
    } else if (error.message) {
      message = error.message;
    }

    const enhanced = new Error(message);
    enhanced.status = status;
    enhanced.data = error.response?.data;
    enhanced.response = error.response;
    return Promise.reject(enhanced);
  }
);

export default api;
