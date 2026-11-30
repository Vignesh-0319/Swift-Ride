const defaultApiUrl = import.meta.env.DEV ? "http://localhost:4000" : "https://swift-ride-b.onrender.com";

const configuredUrl = (import.meta.env.VITE_API_URL?.trim() || defaultApiUrl).replace(/\/+$/, "");

export const API_URL = configuredUrl.startsWith("/") ? configuredUrl : configuredUrl.replace(/\/api$/, "");
