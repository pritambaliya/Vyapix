import api from './api';

export const accountService = {
  async getBillingAccounts() {
    const response = await api.get('/billing-accounts');
    return response.data;
  },

  async createBillingAccount(data) {
    const response = await api.post('/billing-accounts/register', data);
    return response.data;
  },

  async updateStatus(id, status) {
    const response = await api.patch(`/billing-accounts/${id}/status`, { status });
    return response.data;
  },

  async resetPassword(id, { ownerPassword, newPassword, confirmPassword }) {
    const response = await api.patch(`/billing-accounts/${id}/reset-password`, {
      ownerPassword,
      newPassword,
      confirmPassword,
    });
    return response.data;
  },

  async getAccountActivity(id) {
    const response = await api.get(`/billing-accounts/${id}/activity`);
    return response.data;
  },

  async getAllActivities() {
    const response = await api.get('/billing-accounts/activities');
    return response.data;
  },
};

export default accountService;
