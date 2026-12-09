import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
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

const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigins,
    credentials: true,
  })
);

// Razorpay webhook requires raw body for HMAC-SHA256 verification
app.use('/api/webhooks/razorpay', express.raw({ type: 'application/json' }));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

app.get('/health', (_req, res) => {
  sendSuccess(res, { status: 'ok', service: 'morningpail-backend' }, 'Healthy');
});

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
app.use('/api', checkoutRoutes);
app.use('/api', riderRoutes);

app.use(errorHandler);

export default app;
