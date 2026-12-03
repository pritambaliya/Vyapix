import api from './api';

export const shopService = {
  async getShop() {
    const response = await api.get('/shop');
    return response.data;
  },

  async updateShop(data) {
    const response = await api.put('/shop', data);
    return response.data;
  },

  async updateShopLogo(formData) {
    const response = await api.put('/shop/logo', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async deleteShopLogo() {
    const response = await api.delete('/shop/logo');
    return response.data;
  },
};

export default shopService;
