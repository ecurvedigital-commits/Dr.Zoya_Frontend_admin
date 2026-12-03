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
  get: () => api.get("/admin/dashboard"),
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
};

// ---------- 3.3 Payroll ----------
export const payrollApi = {
  get: (year, month) => api.get("/admin/payroll", { params: { year, month } }),
  finalize: (year, month) => api.post("/admin/payroll/finalize", { year, month }),
  reopen: (year, month, reason) => api.post("/admin/payroll/reopen", { year, month, reason }),
};

// ---------- 3.4 Settings, audit & account ----------
export const settingsApi = {
  get: () => api.get("/admin/settings"),
  /** Send any subset; merged on the server. */
  update: (body) => api.put("/admin/settings", body),
};

export const auditApi = {
  list: (params = {}) => api.get("/admin/audit-logs", { params }), // { items, page, limit, total }
};

export const accountApi = {
  changePassword: ({ currentPassword, newPassword }) =>
    api.patch("/admin/me/password", { currentPassword, newPassword }), // 204 → logged out
};
