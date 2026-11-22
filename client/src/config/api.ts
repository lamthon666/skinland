// src/config/api.ts
export const API_BASE = import.meta.env.VITE_API_URL || '';

// Socket.IO URL - same host as API
export const SOCKET_URL = import.meta.env.VITE_API_URL || window.location.origin;
