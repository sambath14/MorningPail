# MorningPail Backend

Node.js, Express, TypeScript, and PostgreSQL (`pg`) backend for MorningPail (Consumer, Rider, Admin).

## Local Development

```bash
cp .env.example .env
npm install
psql "$DATABASE_URL" -f src/db/schema.sql
npm run seed
npm run dev
```

## Deployment (Render)

### 1. Render Web Service Settings
- **Environment**: `Node`
- **Root Directory**: `Backend`
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start` (runs `node dist/server.js`)
- **Health Check Path**: `/health`

### 2. Required Environment Variables
Set these in the Render Dashboard (**Environment** tab):

| Variable | Example / Notes |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Provided automatically by Render (local default: `8000`) |
| `DATABASE_URL` | Neon Postgres connection string (`...?sslmode=require`) |
| `JWT_SECRET` | Strong random secret |
| `JWT_EXPIRES_IN` | `7d` |
| `CORS_ORIGINS` | Comma-separated origins, e.g. `https://admin.morningpail.in,https://app.morningpail.in` |
| `MOCK_OTP` | `123456` (or your test OTP) |
| `ADMIN_EMAIL` | Admin login email for seeding |
| `ADMIN_PASSWORD` | Strong admin password for seeding |
| `RAZORPAY_KEY_ID` | Razorpay key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay key secret |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook signing secret |
| `JOB_SECRET` | Secret header value for `/api/internal/jobs/tick` |
| `FIREBASE_SERVICE_ACCOUNT` | Optional single-line JSON Firebase service-account value for customer push notifications; `private_key` escaped newlines are supported. Push is disabled with a warning when unset. |

### 3. Apply Schema & Seed Hosted Database (Neon)
Run once from your local machine pointing `DATABASE_URL` at your Neon database:

```bash
psql "<NEON_DATABASE_URL>" -f src/db/schema.sql
DATABASE_URL="<NEON_DATABASE_URL>" ADMIN_EMAIL="admin@morningpail.in" ADMIN_PASSWORD="<STRONG_PASS>" npm run seed
```

### 4. Razorpay Webhook Setup
1. In the Razorpay Dashboard, go to **Settings → Webhooks → Add New Webhook**.
2. Set **Webhook URL** to: `https://<your-render-service>.onrender.com/api/webhooks/razorpay`
3. Set **Secret** to the exact value of `RAZORPAY_WEBHOOK_SECRET`.
4. Subscribe to `payment.captured`.

### 5. Cron-job.org Setup (Daily Jobs)
1. Create a new cronjob on [cron-job.org](https://cron-job.org).
2. **URL**: `https://<your-render-service>.onrender.com/api/internal/jobs/tick`
3. **Schedule**: Every 5 minutes (`*/5 * * * *`).
4. **Request Method**: `POST`
5. **Headers**: Add `x-internal-secret: <your JOB_SECRET>`.
