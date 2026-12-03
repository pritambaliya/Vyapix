import api from './api';

export const billingService = {
  async createBill(data) {
    const response = await api.post('/bills', data);
    return response.data;
  },

  async getOwnerBills(params = {}) {
    const response = await api.get('/bills', { params });
    return response.data;
  },

  async getBillingBills(params = {}) {
    const response = await api.get('/bills/billing', { params });
    return response.data;
  },

  async getOwnerBillById(id) {
    const response = await api.get(`/bills/${id}`);
    return response.data;
  },

  async getBillingBillById(id) {
    const response = await api.get(`/bills/billing/${id}`);
    return response.data;
  },

  async refundBill(id) {
    const response = await api.patch(`/bills/${id}/refund`);
    return response.data;
  },

  async downloadOwnerBillPDF(id) {
    const response = await api.get(`/bills/${id}/pdf`, {
      responseType: 'blob',
    });
    return response.data;
  },

  async downloadBillingBillPDF(id) {
    const response = await api.get(`/bills/billing/${id}/pdf`, {
      responseType: 'blob',
    });
    return response.data;
  },

  async downloadOwnerThermalPDF(id) {
    const response = await api.get(`/bills/${id}/thermal`, {
      responseType: 'blob',
    });
    return response.data;
  },

  async downloadBillingThermalPDF(id) {
    const response = await api.get(`/bills/billing/${id}/thermal`, {
      responseType: 'blob',
    });
    return response.data;
  },

  async getOwnerLedgerSummary(params = {}) {
    const response = await api.get('/bills/ledger-summary', { params });
    return response.data;
  },

  async downloadOwnerInvoiceReportPDF() {
    const response = await api.get('/bills/report/pdf', {
      responseType: 'blob',
    });
    return response.data;
  },

  async downloadBillingInvoiceReportPDF() {
    const response = await api.get('/bills/billing/report/pdf', {
      responseType: 'blob',
    });
    return response.data;
  },

  async getBillingLedgerSummary(params = {}) {
    const response = await api.get('/bills/billing/ledger-summary', { params });
    return response.data;
  },
};

export default billingService;
