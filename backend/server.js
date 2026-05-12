// backend/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');

const pool = require('./db');
const passport = require('./config/passport');
const { globalLimiter } = require('./middlewares/rateLimiter');

// Import Routes
const authRoutes = require('./routes/auth.routes');
const marketRoutes = require('./routes/market.routes');
const userRoutes = require('./routes/user.routes');
const transactionRoutes = require('./routes/transaction.routes');
const adminRoutes = require('./routes/admin.routes');

const app = express();
const FRONTEND_URL = process.env.FRONTEND_URL;
const isProduction = process.env.NODE_ENV === 'production';

// Trust proxy khi deploy trên Railway/Heroku (cần thiết cho HTTPS session)
if (isProduction) app.set('trust proxy', 1);

// Setup Socket.io
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: FRONTEND_URL, credentials: true } });
io.on('connection', (socket) => {
    socket.on('join_user_room', (userId) => socket.join(`user_${userId}`));
});

// Inject io vào req để các route con có thể sử dụng (ví dụ: req.io.emit)
app.use((req, res, next) => { req.io = io; next(); });

// Middlewares Cơ Bản
app.use(cors({ origin: FRONTEND_URL, credentials: true }));
app.use(express.json());
app.use('/api/', globalLimiter);
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Cấu hình Session & Passport
const sessionStore = new MySQLStore({ clearExpired: true, checkExpirationInterval: 900000 }, pool);
app.use(session({
    secret: process.env.SESSION_SECRET || 'secret',
    store: sessionStore, 
    resave: true, // Ép buộc lưu lại session để đảm bảo cookie được gửi đi
    saveUninitialized: true,
    rolling: true, // Luôn gửi lại cookie trong mỗi request
    proxy: true,
    cookie: { 
        secure: true, 
        maxAge: 1000 * 60 * 60 * 24 * 7, 
        httpOnly: true, 
        sameSite: 'none'
    }
}));
console.log(`Environment: ${process.env.NODE_ENV}`);
console.log(`Frontend URL: ${FRONTEND_URL}`);
app.use(passport.initialize());
app.use(passport.session());

// ================= GẮN ROUTES (ĐIỀU PHỐI API) =================
app.use('/auth', authRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/admin', adminRoutes);

// Các route cá nhân, lịch sử, tiền bạc, mua bán...
app.use('/api', userRoutes);
app.use('/api', transactionRoutes);

// ================= CẤU HÌNH PHÁT BẢN BUILD (PRODUCTION) =================
app.use(express.static(path.join(__dirname, 'dist')));
app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Chạy Server
const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Monolithic MVC Server is running on port ${PORT}`);
});