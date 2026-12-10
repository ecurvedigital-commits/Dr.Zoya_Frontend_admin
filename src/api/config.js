// Backend address comes from `.env` (VITE_API_URL). The fallback below is used
// only when no .env is present.
export const BASE_URL = (
  import.meta.env.VITE_API_URL ||
  "https://dr-zoya-backend-2u5x.onrender.com/api/v1"
).replace(/\/+$/, "");

// Request timeout in milliseconds (allow Render free-tier cold start ~50s+).
export const TIMEOUT = 65000;
