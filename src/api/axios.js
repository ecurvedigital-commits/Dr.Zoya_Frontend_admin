import axios from "axios";
import { BASE_URL, TIMEOUT } from "./config";
import { clearToken, getToken } from "./token";

/** Fired when the server rejects our token, so the app can log out. */
export const AUTH_EXPIRED_EVENT = "dna-admin:auth-expired";

const BRANCH_STORAGE_KEY = "dna.admin.branch";

export function getActiveBranchId() {
  try {
    return localStorage.getItem(BRANCH_STORAGE_KEY) || "all";
  } catch {
    return "all";
  }
}

export function setActiveBranchId(branchId) {
  try {
    const val = branchId || "all";
    localStorage.setItem(BRANCH_STORAGE_KEY, val);
    return val;
  } catch {
    return branchId || "all";
  }
}

/** Normalised error thrown by every API call. */
export class ApiError extends Error {
  constructor({ status = 0, code = "NETWORK_ERROR", message, details = null }) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const api = axios.create({
  baseURL: BASE_URL,
  timeout: TIMEOUT,
  headers: { Accept: "application/json" },
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const branchId = getActiveBranchId();
  if (branchId && branchId !== "all") {
    config.headers["X-Branch-Id"] = branchId;
  }
  return config;
});

api.interceptors.response.use(
  // Unwrap { success, data } so callers get `data` directly (204 → null).
  (response) => {
    const body = response.data;
    if (body && typeof body === "object" && "data" in body) return body.data;
    return body === "" ? null : body;
  },
  (error) => {
    if (!error.response) {
      const timedOut = error.code === "ECONNABORTED";
      return Promise.reject(
        new ApiError({
          code: timedOut ? "TIMEOUT" : "NETWORK_ERROR",
          message: timedOut
            ? "The server took too long to respond. Please try again."
            : "Cannot reach the server. Check the backend is running and try again.",
        }),
      );
    }

    const { status, data } = error.response;
    const body = data?.error || {};

    // Any 401 except a wrong password → session is gone, go to /login.
    if (status === 401 && body.code !== "INVALID_CREDENTIALS") {
      clearToken();
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }

    return Promise.reject(
      new ApiError({
        status,
        code: body.code || `HTTP_${status}`,
        message: body.message || "Something went wrong. Please try again.",
        details: body.details || null,
      }),
    );
  },
);

/** Turns a relative URL from the API (e.g. selfieUrl "/api/v1/...") into a full URL. */
export function assetUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return new URL(path, BASE_URL).toString();
}

/** A user-friendly message from any error. */
export function errorMessage(err, fallback = "Something went wrong. Please try again.") {
  return err?.message || fallback;
}

export default api;
