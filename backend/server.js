require('dotenv').config();
const { installSteamDnsResolver } = require('./utils/steamDns');
installSteamDnsResolver();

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
const { requireActiveUser } = require('./middlewares/auth');

const authRoutes = require('./routes/auth.routes');
const marketRoutes = require('./routes/market.routes');
const userRoutes = require('./routes/user.routes');
const transactionRoutes = require('./routes/transaction.routes');
const adminRoutes = require('./routes/admin.routes');
const { createWebhookRouter } = require('./routes/webhook.routes');
const { createCommerceRouter } = require('./routes/commerce.routes');
const { CommerceRepository } = require('./repositories/commerce.repository');
const { CommerceService } = require('./services/commerce.service');
const { CommerceController } = require('./controllers/commerce.controller');
const { encryptData } = require('./utils/cryptoHelper');
const { requestContext, notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const { validateApiRequest } = require('./middlewares/apiValidation');
const asyncHandler = require('./middlewares/asyncHandler');
const logger = require('./utils/logger');

const app = express();
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) app.set('trust proxy', 1);
if (isProduction && !process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET is required in production');
}

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: FRONTEND_URL, credentials: true } });

app.use(cors({ origin: FRONTEND_URL, credentials: true }));
app.use(requestContext);
app.use(express.json({ limit: '1mb' }));
app.use('/api/', globalLimiter);
app.use('/api/', validateApiRequest);

const sessionStore = new MySQLStore({ clearExpired: true, checkExpirationInterval: 900000 }, pool);
const sessionMiddleware = session({
    name: 'skinland_session',
    secret: process.env.SESSION_SECRET || 'skinland_local_development_only',
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
        secure: isProduction,
        httpOnly: true,
        maxAge: 1000 * 60 * 60 * 24 * 7,
        sameSite: isProduction ? 'none' : 'lax'
    }
});
const passportInitialize = passport.initialize();
const passportSession = passport.session();

app.use(sessionMiddleware);
app.use(passportInitialize);
app.use(passportSession);
app.use(requireActiveUser);
app.use((req, res, next) => { req.io = io; next(); });

// Authenticate Socket.IO with the signed Passport session. Rooms are server-selected.
io.use((socket, next) => sessionMiddleware(socket.request, {}, next));
io.use((socket, next) => passportInitialize(socket.request, {}, next));
io.use((socket, next) => passportSession(socket.request, {}, next));
io.use((socket, next) => {
    const user = socket.request.user;
    if (!user || user.is_banned) return next(new Error('unauthorized'));
    next();
});
io.on('connection', (socket) => {
    const user = socket.request.user;
    socket.join(`user_${user.id}`);
    if (user.role === 'admin') socket.join('admins');
});

const commerceRepository = new CommerceRepository(pool);
const commerceService = new CommerceService({ repository: commerceRepository, encryptData, io });
const commerceController = new CommerceController(commerceService);

app.get('/api/health', asyncHandler(async (req, res) => {
    await pool.query('SELECT 1');
    res.json({ success: true, status: 'ok' });
}));

app.use('/auth', authRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', userRoutes);
app.use('/api', createCommerceRouter(commerceController));
app.use('/api', transactionRoutes);
app.use('/api/webhooks', createWebhookRouter(commerceController));

const frontendDist = path.join(__dirname, '../client/dist');
app.use(express.static(frontendDist));
app.use((req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/auth/')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
});

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
    logger.info('server_started', { port: Number(PORT), environment: process.env.NODE_ENV || 'development' });
});
