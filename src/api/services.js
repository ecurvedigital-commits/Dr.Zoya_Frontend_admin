// Every admin-side endpoint of the DNA Clinic API (reference v2.0).
// Each function resolves with the response's `data` object, or throws ApiError.
import api from "./axios";

// ---------- 1. Setup & auth ----------
export const healthApi = {
  check: () => api.get("/health"), // { status, time }
};

export const setupApi = {
  status: () => api.get("/setup/status"), // { adminExists, clinicName }
  registerAdmin: ({ name, email, password, phone }) =>
    api.post("/setup/register-admin", { name, email, password, phone: phone || undefined }), // { token, expiresAt, user }
};

export const authApi = {
  login: ({ loginId, password, remember }) =>
    api.post("/auth/login", { loginId, password, remember }), // { token, expiresAt, user }
  me: () => api.get("/auth/me"), // { user }
  logout: () => api.post("/auth/logout"), // 204
};

export const shiftApi = {
  get: () => api.get("/settings/shift"),
};

/** Selfie image URL for a record (prefer record.selfieUrl, which is signed). */
export const selfiePath = (recordId) => `/attendance/${recordId}/selfie`;

// ---------- 3. Admin dashboard ----------
export const dashboardApi = {
  get: (params = {}) => api.get("/admin/dashboard", { params }),
};

// ---------- 3.1 Employees ----------
export const employeesApi = {
  /** params: { q, status: active|inactive|all, page, limit } → { items, page, limit, total } */
  list: (params = {}) => api.get("/admin/employees", { params }),
  get: (id) => api.get(`/admin/employees/${id}`), // { employee }
  /** body: { name, monthlySalary, employeeId?, password?, joiningDate?, designation?, phone?, email? } */
  create: (body) => api.post("/admin/employees", body), // { employee }
  /** body: any of { name, phone, email, designation, joiningDate, isActive } */
  update: (id, body) => api.patch(`/admin/employees/${id}`, body), // { employee }
  setActive: (id, isActive) => api.patch(`/admin/employees/${id}`, { isActive }),
  /** body: { monthlySalary, effectiveFrom?, note? } */
  updateSalary: (id, body) => api.patch(`/admin/employees/${id}/salary`, body), // { employee, revision }
  salaryHistory: (id) => api.get(`/admin/employees/${id}/salary-history`), // { items }
  updatePassword: (id, newPassword) => api.patch(`/admin/employees/${id}/password`, { newPassword }), // { employee }
  /** month is 1-12 */
  attendanceMonth: (id, year, month) =>
    api.get(`/admin/employees/${id}/attendance/month`, { params: { year, month } }),
  salaryMonth: (id, year, month) =>
    api.get(`/admin/employees/${id}/salary/month`, { params: { year, month } }),
};

// ---------- 3.2 Attendance ----------
export const attendanceApi = {
  today: () => api.get("/admin/attendance/today"), // { date, items }
  byDate: (date) => api.get("/admin/attendance", { params: { date } }), // { date, items }
  /** body: { employeeId, date, punchInAt, punchOutAt?, reason } — times ISO or "HH:mm" */
  create: (body) => api.post("/admin/attendance", body), // { record }
  /** body: { punchInAt?, punchOutAt? (null clears), reason } */
  update: (recordId, body) => api.patch(`/admin/attendance/${recordId}`, body), // { record }
  remove: (recordId, reason) => api.delete(`/admin/attendance/${recordId}`, { data: { reason } }), // { deleted, day }
  listLeaves: (params = {}) => api.get("/admin/leaves", { params }),
  reviewLeave: (id, body) => api.post(`/admin/leaves/${id}/review`, body),
};

// ---------- 3.3 Payroll ----------
export const payrollApi = {
  get: (year, month) => api.get("/admin/payroll", { params: { year, month } }),
  finalize: (year, month) => api.post("/admin/payroll/finalize", { year, month }),
  reopen: (year, month, reason) => api.post("/admin/payroll/reopen", { year, month, reason }),
  pay: (body) => api.post("/admin/payroll/pay", body),
  revertPay: (payoutId, reason) => api.delete(`/admin/payroll/pay/${payoutId}`, { data: { reason } }),
};

// ---------- 3.4 Settings, audit & account ----------
export const settingsApi = {
  get: () => api.get("/admin/settings"),
  /** Send any subset; merged on the server. */
  update: (body) => api.put("/admin/settings", body),
};

export const branchesApi = {
  list: (params = {}) => api.get("/admin/branches", { params }),
  create: (body) => api.post("/admin/branches", body),
  update: (id, body) => api.patch(`/admin/branches/${id}`, body),
  remove: (id) => api.delete(`/admin/branches/${id}`),
};

export const auditApi = {
  list: (params = {}) => api.get("/admin/audit-logs", { params }), // { items, page, limit, total }
};

export const accountApi = {
  changePassword: ({ currentPassword, newPassword }) =>
    api.patch("/admin/me/password", { currentPassword, newPassword }), // 204 → logged out
};

// ---------- 4. Inventory Management ----------
function toProductPayload(data, imageFile) {
  if (!imageFile) return data;
  const fd = new FormData();
  Object.entries(data).forEach(([k, val]) => {
    if (val !== undefined && val !== null) fd.append(k, String(val));
  });
  fd.append("image", imageFile);
  return fd;
}

export const inventoryApi = {
  dashboard: (params = {}) => api.get("/admin/inventory/dashboard", { params }),

  // Categories
  listCategories: (params = {}) => api.get("/admin/inventory/categories", { params }),
  createCategory: (body) => api.post("/admin/inventory/categories", body),
  updateCategory: (id, body) => api.patch(`/admin/inventory/categories/${id}`, body),
  deleteCategory: (id) => api.delete(`/admin/inventory/categories/${id}`),

  // Locations
  listLocations: () => api.get("/admin/inventory/locations"),
  createLocation: (body) => api.post("/admin/inventory/locations", body),
  updateLocation: (id, body) => api.patch(`/admin/inventory/locations/${id}`, body),
  deleteLocation: (id) => api.delete(`/admin/inventory/locations/${id}`),

  // Suppliers
  listSuppliers: (params = {}) => api.get("/admin/inventory/suppliers", { params }),
  getSupplier: (id) => api.get(`/admin/inventory/suppliers/${id}`),
  createSupplier: (body) => api.post("/admin/inventory/suppliers", body),
  updateSupplier: (id, body) => api.patch(`/admin/inventory/suppliers/${id}`, body),
  deleteSupplier: (id) => api.delete(`/admin/inventory/suppliers/${id}`),

  // Products
  listProducts: (params = {}) => api.get("/admin/inventory/products", { params }),
  getProduct: (id) => api.get(`/admin/inventory/products/${id}`),
  createProduct: (data, imageFile) => api.post("/admin/inventory/products", toProductPayload(data, imageFile)),
  updateProduct: (id, data, imageFile) => api.patch(`/admin/inventory/products/${id}`, toProductPayload(data, imageFile)),
  restoreProduct: (id) => api.patch(`/admin/inventory/products/${id}/restore`),
  deleteProduct: (id, permanent = false) =>
    api.delete(`/admin/inventory/products/${id}`, { params: permanent ? { permanent: "true" } : undefined }),

  // Purchase Orders
  listPurchases: (params = {}) => api.get("/admin/inventory/purchases", { params }),
  getPurchase: (id) => api.get(`/admin/inventory/purchases/${id}`),
  createPurchase: (body) => api.post("/admin/inventory/purchases", body),
  updatePurchase: (id, body) => api.patch(`/admin/inventory/purchases/${id}`, body),
  submitPurchase: (id) => api.post(`/admin/inventory/purchases/${id}/submit`),
  cancelPurchase: (id, reason) => api.post(`/admin/inventory/purchases/${id}/cancel`, { reason }),
  recordPayment: (id, body) => api.post(`/admin/inventory/purchases/${id}/payment`, body),

  // Goods Receipts & Purchase Returns
  listGoodsReceipts: (params = {}) => api.get("/admin/inventory/goods-receipts", { params }),
  createGoodsReceipt: (body) => api.post("/admin/inventory/goods-receipts", body),
  listPurchaseReturns: (params = {}) => api.get("/admin/inventory/purchase-returns", { params }),
  createPurchaseReturn: (body) => api.post("/admin/inventory/purchase-returns", body),

  // Stock & Movements
  listStock: (params = {}) => api.get("/admin/inventory/stock", { params }),
  listTransactions: (params = {}) => api.get("/admin/inventory/transactions", { params }),
  manualInward: (body) => api.post("/admin/inventory/stock/inward", body),
  stockOutward: (body) => api.post("/admin/inventory/stock/outward", body),
  stockAdjustment: (body) => api.post("/admin/inventory/stock/adjustment", body),
  stockTransfer: (body) => api.post("/admin/inventory/stock/transfer", body),

  // Batches & Expiry
  listBatches: (params = {}) => api.get("/admin/inventory/batches", { params }),
  updateBatchStatus: (id, body) => api.patch(`/admin/inventory/batches/${id}/status`, body),
  expiryAlerts: (params = {}) => api.get("/admin/inventory/expiry-alerts", { params }),

  // Staff Stock Discrepancy Reports
  listDiscrepancies: (params = {}) => api.get("/admin/inventory/discrepancies", { params }),
  resolveDiscrepancy: (id, body) => api.post(`/admin/inventory/discrepancies/${id}/resolve`, body),

  // Reports
  getReport: (type, params = {}) => api.get(`/admin/inventory/reports/${type}`, { params }),

  // Product Sales Ledger
  listSales: (params = {}) => api.get("/admin/inventory/sales", { params }),
  salesPatients: (q = "") => api.get("/admin/inventory/sales/patients", { params: { q } }),
  getSale: (id) => api.get(`/admin/inventory/sales/${id}`),
  updateSaleCustomer: (id, body) => api.patch(`/admin/inventory/sales/${id}/customer`, body),
};

// ---------- 5. Finance, Expenses, P&L & Appointments ----------
export const financeApi = {
  // Expenses & Staff Claims
  listExpenses: (params = {}) => api.get("/admin/finance/expenses", { params }),
  createExpense: (body) => api.post("/admin/finance/expenses", body),
  updateExpense: (id, body) => api.patch(`/admin/finance/expenses/${id}`, body),
  deleteExpense: (id) => api.delete(`/admin/finance/expenses/${id}`),
  listClaims: (params = {}) => api.get("/admin/finance/expense-claims", { params }),
  reviewClaim: (id, body) => api.post(`/admin/finance/expense-claims/${id}/review`, body),

  // Profit & Loss
  getPnL: (params = {}) => api.get("/admin/finance/pnl", { params }),

  // Appointments & Consultations (Admin)
  listAppointments: (params = {}) => api.get("/admin/finance/appointments", { params }),
  checkAppointmentConflicts: (id, params = {}) => api.get(`/admin/finance/appointments/${id}/conflicts`, { params }),
  confirmAppointment: (id, body = {}) => api.post(`/admin/finance/appointments/${id}/confirm`, body),
  listConsultations: (params = {}) => api.get("/admin/finance/consultations", { params }),
  listServices: () => api.get("/admin/finance/services"),
  createService: (body) => api.post("/admin/finance/services", body),
  updateService: (id, body) => api.patch(`/admin/finance/services/${id}`, body),
  deleteService: (id) => api.delete(`/admin/finance/services/${id}`),

  // Shared Front Desk actions (admin also allowed)
  suggestPatients: (q = "") => api.get("/appointments/patients", { params: { q } }),
  createAppointment: (body) => api.post("/appointments", body),
  collectAppointmentPayment: (id, body) => api.post(`/appointments/${id}/collect-payment`, body),
  updateAppointmentStatus: (id, body) => api.patch(`/appointments/${id}/status`, body),
  logAppointmentWhatsApp: (id, body = {}) => api.post(`/appointments/${id}/whatsapp-log`, body),
  createConsultation: (body) => api.post("/consultations", body),
  updateConsultation: (id, body) => api.patch(`/consultations/${id}`, body),
  collectConsultationPayment: (id, body) => api.post(`/consultations/${id}/collect-payment`, body),
  updateConsultationStatus: (id, body) => api.patch(`/consultations/${id}/status`, body),
};

// ---------- 6. Patients & Phase-Wise Billing ----------
function toPatientPayload(data, imageFile) {
  if (!imageFile) return data;
  const fd = new FormData();
  Object.entries(data).forEach(([k, val]) => {
    if (val === undefined || val === null) return;
    fd.append(k, Array.isArray(val) ? JSON.stringify(val) : String(val));
  });
  fd.append("image", imageFile);
  return fd;
}

export const patientsApi = {
  config: () => api.get("/patients/config"),
  list: (params = {}) => api.get("/patients", { params }),
  get: (id) => api.get(`/patients/${id}`),
  create: (data, imageFile) => api.post("/patients", toPatientPayload(data, imageFile)),
  update: (id, data, imageFile) => api.patch(`/patients/${id}`, toPatientPayload(data, imageFile)),
  remove: (id) => api.delete(`/patients/${id}`),
  restore: (id) => api.patch(`/patients/${id}/restore`),
  permanentRemove: (id) => api.delete(`/patients/${id}?permanent=true`),
  importCsv: (rows) => api.post("/patients/import", { rows }),

  listAlertPresets: () => api.get("/patients/alert-presets"),
  createAlertPreset: (label) => api.post("/patients/alert-presets", { label }),
  updateAlertPreset: (id, label) => api.patch(`/patients/alert-presets/${id}`, { label }),
  deleteAlertPreset: (id) => api.delete(`/patients/alert-presets/${id}`),

  addNote: (id, body) => api.post(`/patients/${id}/notes`, body),
  deleteNote: (id, noteId) => api.delete(`/patients/${id}/notes/${noteId}`),
  addQuestionnaire: (id, body) => api.post(`/patients/${id}/questionnaires`, body),
  addConsent: (id, body) => api.post(`/patients/${id}/consents`, body),
  uploadFile: (id, data, file) => {
    const fd = new FormData();
    Object.entries(data).forEach(([k, val]) => {
      if (val !== undefined && val !== null) fd.append(k, String(val));
    });
    fd.append("file", file);
    return api.post(`/patients/${id}/files`, fd);
  },
  deleteFile: (id, fileId) => api.delete(`/patients/${id}/files/${fileId}`),
  linkFamily: (id, body) => api.post(`/patients/${id}/family`, body),
  unlinkFamily: (id, linkId) => api.delete(`/patients/${id}/family/${linkId}`),

  listInvoices: (params = {}) => api.get("/patients/invoices/all", { params }),
  createInvoice: (patientId, body) => api.post(`/patients/${patientId}/invoices`, body),
  updateInvoice: (invoiceId, body) => api.patch(`/patients/invoices/${invoiceId}`, body),
  deleteInvoice: (invoiceId, reason) => api.delete(`/patients/invoices/${invoiceId}`, { data: { reason } }),
  acceptPayment: (invoiceId, body) => api.post(`/patients/invoices/${invoiceId}/payments`, body),
  cancelInvoice: (invoiceId, reason) => api.post(`/patients/invoices/${invoiceId}/cancel`, { reason }),
};

// ---------- 7. Staff Tasks & Verification ----------
export const tasksApi = {
  listTemplates: (params = {}) => api.get("/admin/tasks/templates", { params }),
  createTemplate: (body) => api.post("/admin/tasks/templates", body),
  updateTemplate: (id, body) => api.patch(`/admin/tasks/templates/${id}`, body),
  deleteTemplate: (id) => api.delete(`/admin/tasks/templates/${id}`),
  listOccurrences: (params = {}) => api.get("/admin/tasks/occurrences", { params }),
  verify: (id, body) => api.post(`/admin/tasks/occurrences/${id}/verify`, body),
};
