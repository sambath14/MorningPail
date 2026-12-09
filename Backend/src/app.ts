import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { AppError } from './utils/errorResponse';
import { sendSuccess } from './utils/successResponse';
import authRoutes from './routes/auth.routes';
import productRoutes from './routes/product.routes';
import settingsRoutes from './routes/settings.routes';
import walletRoutes from './routes/wallet.routes';
import subscriptionRoutes from './routes/subscription.routes';
import orderRoutes from './routes/order.routes';
import checkoutRoutes from './routes/checkout.routes';
import riderRoutes from './routes/rider.routes';
import adminRoutes from './routes/admin.routes';
import bottleReturnRoutes from './routes/bottleReturn.routes';
import customerRoutes from './routes/customer.routes';
import * as customerController from './controllers/customer.controller';
import { authenticate } from './middleware/auth';
import { authorize } from './middleware/authorize';
import { validate } from './middleware/validate';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());

const corsOptions: cors.CorsOptions = {
  origin(origin, callback) {
    // Allow non-browser clients (curl, Razorpay webhooks, cron-job.org) with no Origin header
    if (!origin) return callback(null, true);
    const normalized = origin.trim().replace(/\/+$/, '');
    if (env.corsOrigins.includes(normalized)) {
      return callback(null, true);
    }
    return callback(new AppError('Origin not allowed by CORS', 403));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));

// Razorpay webhook requires raw body for HMAC-SHA256 verification
app.use('/api/webhooks/razorpay', express.raw({ type: 'application/json' }));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

app.get('/health', (_req, res) => {
  sendSuccess(res, { status: 'ok', service: 'morningpail-backend' }, 'Healthy');
});
app.get('/api/time', customerController.getTime);

app.use('/api/admin', adminRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/customer/wallet', walletRoutes);
app.use('/api/customer/subscriptions', subscriptionRoutes);
app.use('/api/customer/orders', orderRoutes);
app.use('/api/customer/bottle-returns', bottleReturnRoutes);
app.use('/api/customer/collect-bottles', bottleReturnRoutes);
app.use('/api/bottle-returns', bottleReturnRoutes);
app.use('/api/customer', customerRoutes);
app.get('/api/notifications', authenticate, authorize('customer'), customerController.getNotifications);
app.post('/api/notifications/read', authenticate, authorize('customer'), validate(customerController.markReadSchema), customerController.markNotificationsRead);
app.use('/api', checkoutRoutes);
app.use('/api', riderRoutes);

app.use((_req, _res, next) => {
  next(new AppError('Route not found', 404));
});

app.use(errorHandler);

export default app;
