import api from './api'

// Simplified Categories API
export const categoriesAPI = {
  getAll: (params) => api.get('/master-data/categories/', { params }),
  getById: (id) => api.get(`/master-data/categories/${id}`),
  getSummary: () => api.get('/master-data/categories/summary'),
  create: (data) => api.post('/master-data/categories/', data),
  update: (id, data) => api.put(`/master-data/categories/${id}`, data),
  delete: (id) => api.delete(`/master-data/categories/${id}`),
}

// Simplified Product Details API
export const productDetailsAPI = {
  getAll: (params) => api.get('/master-data/product-details/', { params }),
  getById: (id) => api.get(`/master-data/product-details/${id}`),
  getByStyleNo: (styleNo) => api.get(`/master-data/product-details/style/${styleNo}`),
  create: (data) => api.post('/master-data/product-details/', data),
  update: (id, data) => api.put(`/master-data/product-details/${id}`, data),
  delete: (id) => api.delete(`/master-data/product-details/${id}`),
}

// Suppliers API (keeping existing)
export const suppliersAPI = {
  getAll: (params) => api.get('/master-data/suppliers/', { params }),
  getById: (id) => api.get(`/master-data/suppliers/${id}`),
  create: (data) => api.post('/master-data/suppliers/', data),
  update: (id, data) => api.put(`/master-data/suppliers/${id}`, data),
  delete: (id) => api.delete(`/master-data/suppliers/${id}`),
}

// Monthly Bills API (placeholder for now)
export const monthlyBillsAPI = {
  getAll: (params) => api.get('/master-data/monthly-bills/', { params }),
  getById: (id) => api.get(`/master-data/monthly-bills/${id}`),
  create: (data) => api.post('/master-data/monthly-bills/', data),
  update: (id, data) => api.put(`/master-data/monthly-bills/${id}`, data),
  delete: (id) => api.delete(`/master-data/monthly-bills/${id}`),
}
