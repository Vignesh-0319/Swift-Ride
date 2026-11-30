const defaultApiUrl = import.meta.env.DEV ? "http://localhost:4000" : "https://swift-ride-b.onrender.com";

export const API_URL = (import.meta.env.VITE_API_URL?.trim() || defaultApiUrl)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");
