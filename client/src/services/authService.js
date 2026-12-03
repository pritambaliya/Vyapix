import api from './api';

export const authService = {
  async registerOwner(formData) {
    const response = await api.post('/auth/register', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async getLoginCaptcha(previousCaptchaId) {
    const params = previousCaptchaId ? { previousCaptchaId } : undefined;
    const response = await api.get('/auth/captcha', { params });
    return response.data;
  },

  async loginOwner(email, password, { captchaId, captchaInput } = {}) {
    const response = await api.post('/auth/login', {
      email,
      password,
      captchaId,
      captchaInput,
    });
    return response.data;
  },

  async getOwnerProfile() {
    const response = await api.get('/auth/me');
    return response.data;
  },

  async loginBilling(billingCode, password, { captchaId, captchaInput } = {}) {
    const response = await api.post('/billing-accounts/login', {
      billingCode,
      password,
      captchaId,
      captchaInput,
    });
    return response.data;
  },

  async getBillingProfile() {
    const response = await api.get('/billing-accounts/me');
    return response.data;
  },

  async requestPasswordResetOtp(email) {
    const response = await api.post('/auth/forgot-password/request-otp', {
      email,
    });
    return response.data;
  },

  async verifyPasswordResetOtp(email, otp) {
    const response = await api.post('/auth/forgot-password/verify-otp', {
      email,
      otp,
    });
    return response.data;
  },

  async resetOwnerPassword({ resetToken, newPassword, confirmPassword }) {
    const response = await api.post('/auth/forgot-password/reset-password', {
      resetToken,
      newPassword,
      confirmPassword,
    });
    return response.data;
  },

  async logout() {
    const response = await api.post('/auth/logout');
    return response.data;
  },
};

export default authService;
