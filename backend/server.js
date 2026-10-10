// backend/server.js
require('dotenv').config();

// ==================== FIX DNS & SNI BỊ CHẶN STEAM (ISP Việt Nam) ====================
// steamcommunity.com bị chặn bởi ISP Việt Nam ở cả tầng DNS lẫn TLS SNI.
// Patch này giải quyết bằng cách:
// 1. Dùng Google/Cloudflare DNS để phân giải IP thực của Steam.
// 2. Ghi đè https.request để định tuyến trực tiếp qua IP thực và giả mạo TLS SNI sang google.com.
const dns = require('dns');
const https = require('https');

const steamResolver = new dns.Resolver();
steamResolver.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);

const STEAM_DOMAINS = [
  'steamcommunity.com',
  'api.steampowered.com',
  'store.steampowered.com',
  'steamstatic.com',
  'community.steamstatic.com',
  'community.cloudflare.steamstatic.com'
];

const FALLBACK_IPS = {
  'steamcommunity.com': '184.85.112.102',
  'api.steampowered.com': '184.85.112.102',
  'store.steampowered.com': '23.53.209.222',
  'steamstatic.com': '23.53.209.222',
  'community.steamstatic.com': '199.232.215.52',
  'community.cloudflare.steamstatic.com': '113.171.10.138'
};

const resolvedIps = {};

const preResolveSteamDomains = () => {
  STEAM_DOMAINS.forEach(domain => {
    steamResolver.resolve4(domain, (err, addrs) => {
      if (!err && addrs && addrs.length > 0) {
        resolvedIps[domain] = addrs[0];
      } else {
        resolvedIps[domain] = FALLBACK_IPS[domain];
      }
    });
  });
};
preResolveSteamDomains();
setInterval(preResolveSteamDomains, 60 * 60 * 1000);

// Patch dns.lookup để sửa các thư viện dùng raw lookup
const _origLookup = dns.lookup.bind(dns);
dns.lookup = function(hostname, options, callback) {
  if (typeof options === 'function') { callback = options; options = {}; }
  const opts = (typeof options === 'object' && options) ? options : {};
  const matched = STEAM_DOMAINS.find(d => hostname === d || hostname.endsWith('.' + d));
  if (matched) {
    const ip = resolvedIps[hostname] || resolvedIps[matched] || FALLBACK_IPS[matched];
    if (typeof callback === 'function') {
      if (opts.all) callback(null, [{ address: ip, family: 4 }]);
      else callback(null, ip, 4);
    }
  } else {
    _origLookup(hostname, options, callback);
  }
};

// Patch https.request để bypass SNI block của ISP
const originalRequest = https.request;
https.request = function(options, callback) {
  let opts = typeof options === 'string' ? new URL(options) : options;
  if (options && typeof options === 'object') {
    opts = { ...options };
    if (options.headers) opts.headers = { ...options.headers };
  }

  const host = opts.hostname || opts.host;
  if (host) {
    const matchedDomain = STEAM_DOMAINS.find(d => host === d || host.endsWith('.' + d));
    if (matchedDomain) {
      const targetIp = resolvedIps[host] || resolvedIps[matchedDomain] || FALLBACK_IPS[matchedDomain];
      if (targetIp) {
        if (!opts.headers) opts.headers = {};
        if (!opts.headers['Host'] && !opts.headers['host']) {
          opts.headers['Host'] = host;
        }
        opts.hostname = targetIp;
        delete opts.host;
        opts.servername = 'google.com'; // Fake SNI to bypass TLS block
        opts.rejectUnauthorized = false; // Disable validation since cert won't match google.com
      }
    }
  }

  return originalRequest.call(this, opts, callback);
};
// =====================================================================================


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
const webhookRoutes = require('./routes/webhook.routes');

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
const corsOrigin = FRONTEND_URL || 'http://localhost:5173';
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());
app.use('/api/', globalLimiter);
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Cấu hình Session & Passport
const sessionStore = new MySQLStore({ clearExpired: true, checkExpirationInterval: 900000 }, pool);
app.use(session({
    name: 'skinland_session',
    secret: process.env.SESSION_SECRET || 'skinland_dev_secret',
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
        secure: isProduction,          // true chỉ trên HTTPS (Railway), false trên localhost
        httpOnly: true,
        maxAge: 1000 * 60 * 60 * 24 * 7,
        sameSite: isProduction ? 'none' : 'lax'  // 'lax' cho phép redirect từ Steam trên localhost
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
app.use('/api/webhooks', webhookRoutes);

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