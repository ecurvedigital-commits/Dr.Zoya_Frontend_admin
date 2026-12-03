// JWT storage. "Remember me" keeps it in localStorage, otherwise in sessionStorage.
// A separate key from the employee app, so both can run on the same domain.
const KEY = "dna.admin.token";

export function getToken() {
  return localStorage.getItem(KEY) || sessionStorage.getItem(KEY);
}

export function setToken(token, remember) {
  clearToken();
  (remember ? localStorage : sessionStorage).setItem(KEY, token);
}

export function clearToken() {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
}
