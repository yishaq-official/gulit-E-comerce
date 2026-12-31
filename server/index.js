const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const connectDB = require('./config/db');
const { securityHeaders, createRateLimiter } = require('./middleware/securityMiddleware');
const userRoutes = require('./routes/userRoutes');
const productRoutes = require('./routes/productRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const orderRoutes = require('./routes/orderRoutes');
const sellerRoutes = require('./routes/sellerRoutes');
const sellerProductRoutes = require('./routes/sellerProductRoutes');
const adminAuthRoutes = require('./routes/adminAuthRoutes');
const adminSellerRoutes = require('./routes/adminSellerRoutes');
const adminUserRoutes = require('./routes/adminUserRoutes');
const adminOrderRoutes = require('./routes/adminOrderRoutes');
const adminFinanceRoutes = require('./routes/adminFinanceRoutes');
const adminSupportRoutes = require('./routes/adminSupportRoutes');
const adminSystemRoutes = require('./routes/adminSystemRoutes');
const platformUpdateRoutes = require('./routes/platformUpdateRoutes');

dotenv.config();

// Validate critical environment variables before starting
const REQUIRED_ENV_VARS = ['DATABASE_URL', 'JWT_SECRET'];
const missingEnv = REQUIRED_ENV_VARS.filter((name) => !process.env[name]);
if (missingEnv.length > 0) {
  console.error(`Missing required environment variables: ${missingEnv.join(', ')}`);
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3000;

// Trust first reverse proxy (Render/Railway/Nginx) so rate limiting uses the real client IP
app.set('trust proxy', 1);

// CORS allowlist (comma-separated CLIENT_URL env var; strips trailing slashes)
const normalizeOrigin = (url) => String(url || '').trim().replace(/\/+$/, '');
const allowedOrigins = (process.env.CLIENT_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173'))
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

app.use(securityHeaders);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true); // Allow non-browser / server-to-server requests
      if (allowedOrigins.includes(normalizeOrigin(origin))) return callback(null, true);
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Targeted rate limiters on auth, password reset, and upload endpoints
const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30, message: 'Too many authentication attempts. Please try again later.' });
const resetLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many password reset requests. Please try again later.' });
const uploadLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 40, message: 'Too many uploads. Please try again later.' });

app.use('/api/users/login', authLimiter);
app.use('/api/users/register', authLimiter);
app.use('/api/users/google', authLimiter);
app.use('/api/users/forgot-password', resetLimiter);
app.use('/api/users/reset-password', resetLimiter);
app.use('/api/sellers/login', authLimiter);
app.use('/api/sellers/google', authLimiter);
app.use('/api/sellers/forgot-password', resetLimiter);
app.use('/api/sellers/reset-password', resetLimiter);
app.use('/api/admin/auth/login', authLimiter);
app.use('/api/admin/auth/google', authLimiter);
app.use('/api/admin/auth/forgot-password', resetLimiter);
app.use('/api/admin/auth/reset-password', resetLimiter);
app.use('/api/upload', uploadLimiter);

// Routes
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/orders', orderRoutes);

// Sellers routes
app.use('/api/sellers', sellerRoutes);
app.use('/api/sellers/products', sellerProductRoutes);
app.use('/api/admin/auth', adminAuthRoutes);
app.use('/api/admin/sellers', adminSellerRoutes);
app.use('/api/admin/users', adminUserRoutes);
app.use('/api/admin/orders', adminOrderRoutes);
app.use('/api/admin/finance', adminFinanceRoutes);
app.use('/api/admin/support', adminSupportRoutes);
app.use('/api/admin/system', adminSystemRoutes);
app.use('/api/platform', platformUpdateRoutes);

// Block direct public access to legacy KYC documents stored inside /uploads
const KYC_FILE_PATTERN = /^\/?(idCardImage|merchantLicenseImage|taxReceiptImage)-/i;
app.use(
  '/uploads',
  (req, res, next) => {
    if (KYC_FILE_PATTERN.test(req.path)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    return next();
  },
  express.static(path.join(__dirname, '/uploads'))
);

// Health check endpoints for hosting platforms (Render, etc.)
app.get('/', (req, res) => {
  return res.status(200).json({ status: 'ok', service: 'gulit-api' });
});

app.get('/health', (req, res) => {
  return res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

// JSON 404 handler for unknown API routes
app.use('/api', (req, res) => {
  return res.status(404).json({ message: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Global JSON error handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = res.statusCode && res.statusCode >= 400 ? res.statusCode : 500;
  let message = err?.message || 'Server Error';

  if (err?.code === 'LIMIT_FILE_SIZE') {
    statusCode = 413;
    message = 'File too large. Maximum allowed size is 5 MB.';
  } else if (err?.code === 'LIMIT_FILE_COUNT' || err?.code === 'LIMIT_UNEXPECTED_FILE') {
    statusCode = 400;
    message = 'Too many or unexpected upload files.';
  } else if (err?.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid resource identifier';
  } else if (err?.name === 'ValidationError') {
    statusCode = 400;
  } else if (err?.code === 11000) {
    statusCode = 409;
    message = 'Resource already exists';
  } else if (err?.message === 'Origin not allowed by CORS') {
    statusCode = 403;
  } else if (err?.message?.includes('Invalid file type') || err?.message?.includes('Images only!')) {
    statusCode = 400;
  }

  if (statusCode >= 500) {
    console.error(err);
    if (process.env.NODE_ENV === 'production') {
      message = 'Internal server error';
    }
  }

  return res.status(statusCode).json({
    message,
    ...(process.env.NODE_ENV === 'production' ? {} : { stack: err?.stack }),
  });
});

// Fail fast if database connection fails before accepting traffic
const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`backend is listening successfully at PORT ${PORT}.`);
    });
  } catch (err) {
    console.error('Server startup aborted:', err.message);
    process.exit(1);
  }
};

startServer();
