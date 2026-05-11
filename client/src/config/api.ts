// src/config/api.ts
// ===========================================================
// File cấu hình trung tâm - KHÔNG hardcode IP ở đây
// Tất cả URL API đều lấy từ biến môi trường VITE_API_URL
// ===========================================================

// Khi build production với Vercel/Railway, VITE_API_URL sẽ được inject
// Khi dev local, dùng proxy của vite.config.ts nên để trống ''
export const API_BASE = import.meta.env.VITE_API_URL || '';

// Socket.IO URL - cùng server với API
export const SOCKET_URL = import.meta.env.VITE_API_URL || window.location.origin;
