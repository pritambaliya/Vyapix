import api from './api';

const adminAuthService = {
  async login({ email, password, rememberMe }) {
    const res = await api.post('/admin/auth/login', { email, password, rememberMe });
    return res.data;
  },

  async logout() {
    const res = await api.post('/admin/auth/logout');
    return res.data;
  },

  async getMe() {
    const res = await api.get('/admin/auth/me');
    return res.data;
  },
};

export default adminAuthService;
