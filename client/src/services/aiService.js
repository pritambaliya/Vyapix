import api from './api';

export const aiService = {
  async sendMessage({
    message,
    history = [],
    previousInteractionId = null,
    currentPath = '',
  }) {
    const response = await api.post('/ai/chat', {
      message,
      history,
      previousInteractionId: previousInteractionId || undefined,
      currentPath: currentPath || undefined,
    });
    return response.data;
  },

  async generatePackagingImages({
    productName,
    categoryName = '',
    brandName = '',
    packagingDetails = '',
  }) {
    const response = await api.post('/ai/generate-packaging', {
      productName,
      categoryName,
      brandName,
      packagingDetails,
    });
    return response.data;
  },

  async getPackagingUsage() {
    const response = await api.get('/ai/usage');
    return response.data;
  },
};

export default aiService;
