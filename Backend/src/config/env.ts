import dotenv from 'dotenv';

dotenv.config();

const REQUIRED_VARS = [
  'DATABASE_URL',
  'JWT_SECRET',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
  'JOB_SECRET',
  'ADMIN_EMAIL',
  'ADMIN_PASSWORD',
  'MOCK_OTP',
] as const;

for (const key of REQUIRED_VARS) {
  if (!process.env[key] || process.env[key]!.trim() === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

const nodeEnv = process.env.NODE_ENV || 'development';
const rawOrigins = [
  ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : []),
  ...(process.env.CRM_URL ? process.env.CRM_URL.split(',') : []),
  ...(nodeEnv !== 'production' ? ['http://localhost:5173', 'http://127.0.0.1:5173'] : []),
];

const corsOrigins = Array.from(
  new Set(rawOrigins.map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean))
);

if (corsOrigins.length === 0) {
  throw new Error('Missing required environment variable: CORS_ORIGINS or CRM_URL');
}

export const env = {
  port: Number(process.env.PORT) || 8000,
  nodeEnv,
  databaseUrl: process.env.DATABASE_URL!,
  jwtSecret: process.env.JWT_SECRET!,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigins,
  crmUrl: process.env.CRM_URL?.trim().replace(/\/+$/, '') || '',
  mockOtp: process.env.MOCK_OTP!,
  razorpayKeyId: process.env.RAZORPAY_KEY_ID!,
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET!,
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET!,
  jobSecret: process.env.JOB_SECRET!,
  adminEmail: process.env.ADMIN_EMAIL!,
  adminPassword: process.env.ADMIN_PASSWORD!,
  firebaseServiceAccount: process.env.FIREBASE_SERVICE_ACCOUNT || '',
};
