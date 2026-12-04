import api from './api';

const adminAdsService = {
  async list(params = {}) {
    const res = await api.get('/admin/ads', { params });
    return res.data;
  },

  async getById(id) {
    const res = await api.get(`/admin/ads/${id}`);
    return res.data;
  },

  async create(formData) {
    const res = await api.post('/admin/ads', formData);
    return res.data;
  },

  async update(id, formData) {
    const res = await api.put(`/admin/ads/${id}`, formData);
    return res.data;
  },

  async toggleStatus(id, isActive) {
    const res = await api.patch(`/admin/ads/${id}/status`, { isActive });
    return res.data;
  },

  async remove(id) {
    const res = await api.delete(`/admin/ads/${id}`);
    return res.data;
  },

  async listAdvertisers(params = {}) {
    const res = await api.get('/admin/advertisers', { params });
    return res.data;
  },
};

export default adminAdsService;
