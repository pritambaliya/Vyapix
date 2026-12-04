import api from './api';

const adminPlatformService = {
  async getOverview() {
    const res = await api.get('/admin/overview');
    return res.data;
  },

  async getAnalytics(params = {}) {
    const res = await api.get('/admin/analytics', { params });
    return res.data;
  },

  async getAdSense() {
    const res = await api.get('/admin/adsense');
    return res.data;
  },

  async updateAdSense(payload) {
    const res = await api.put('/admin/adsense', payload);
    return res.data;
  },

  async getActivityLogs(params = {}) {
    const res = await api.get('/admin/activity-logs', { params });
    return res.data;
  },

  async getSettings() {
    const res = await api.get('/admin/settings');
    return res.data;
  },

  async updateSettings(payload) {
    const res = await api.put('/admin/settings', payload);
    return res.data;
  },

  async getGlobalAdControl() {
    const res = await api.get('/admin/ad-control');
    return res.data;
  },

  async updateGlobalAdControl(payload) {
    const res = await api.put('/admin/ad-control', payload);
    return res.data;
  },

  async listShops(params = {}) {
    const res = await api.get('/admin/shops', { params });
    return res.data;
  },

  async getShopAdDetails(shopId) {
    const res = await api.get(`/admin/shops/${shopId}`);
    return res.data;
  },

  async updateShopAdStatus(shopId, adsEnabled) {
    const res = await api.patch(`/admin/shops/${shopId}/ads`, { adsEnabled });
    return res.data;
  },

  async bulkUpdateShopAdStatus(payload) {
    const res = await api.patch('/admin/shops/bulk/ads', payload);
    return res.data;
  },
};

export default adminPlatformService;
