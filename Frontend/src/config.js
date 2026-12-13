const defaultApiUrl = import.meta.env.PROD
  ? "https://memocare-ai-backend.onrender.com"
  : "http://127.0.0.1:8000";
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const isLocalApiUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(
  configuredApiUrl || ""
);
const apiUrl = import.meta.env.PROD && isLocalApiUrl
  ? defaultApiUrl
  : configuredApiUrl || defaultApiUrl;

export const API_BASE_URL = apiUrl.replace(/\/$/, "");