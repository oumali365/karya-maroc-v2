import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ApiRequest, ApiResponse } from './src/server/http.ts';
import {
  handleAdminAction,
  handleAdminDashboard,
  handleAdminLogout,
  handleAdminReceiptUrl,
  handleAdminSession,
  handleAdminVerifyPin,
} from './src/server/adminHandlers.ts';
import {
  handleAgencyAction,
  handleAgencyAuth,
  handleAgencyData,
  handleAgencyLogout,
  handleAgencySession,
} from './src/server/agencyHandlers.ts';
import { handleReceiptUploadUrl } from './src/server/bookingHandlers.ts';
import { handleCronExpireBookings } from './src/server/cronHandlers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const args = process.argv.slice(2);
let PORT = Number(process.env.PORT && process.env.PORT !== '8080' ? process.env.PORT : 3000);
let HOST = '0.0.0.0';

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--port' && args[i + 1]) {
    PORT = Number(args[i + 1]);
    i++;
  } else if (arg.startsWith('--port=')) {
    PORT = Number(arg.split('=')[1]);
  } else if (arg === '--host' && args[i + 1]) {
    HOST = args[i + 1];
    i++;
  } else if (arg.startsWith('--host=')) {
    HOST = arg.split('=')[1];
  }
}

const isProduction = process.env.NODE_ENV === 'production';

function adapt(
  fn: (req: ApiRequest, res: ApiResponse) => unknown | Promise<unknown>,
): express.RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req as unknown as ApiRequest, res as unknown as ApiResponse)).catch(next);
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '8mb' }));
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err) {
      return res.status(400).json({ ok: false, error: 'صيغة الطلب غير صالحة.' });
    }
    return next(err);
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'karya-morocco-spa',
      timestamp: new Date().toISOString(),
    });
  });

  // Admin API routes
  app.get('/api/admin/session', adapt(handleAdminSession));
  app.post('/api/admin/verify-pin', adapt(handleAdminVerifyPin));
  app.post('/api/admin/logout', adapt(handleAdminLogout));
  app.get('/api/admin/dashboard', adapt(handleAdminDashboard));
  app.post('/api/admin/action', adapt(handleAdminAction));
  app.get('/api/admin/receipt-url', adapt(handleAdminReceiptUrl));

  // Agency API routes
  app.get('/api/agency/session', adapt(handleAgencySession));
  app.post('/api/agency/auth', adapt(handleAgencyAuth));
  app.post('/api/agency/logout', adapt(handleAgencyLogout));
  app.get('/api/agency/data', adapt(handleAgencyData));
  app.post('/api/agency/action', adapt(handleAgencyAction));

  // Customer receipt signed upload route
  app.post('/api/bookings/receipt-upload', adapt(handleReceiptUploadUrl));

  // Cron route for stale pending booking expiration
  app.all('/api/cron/expire-bookings', adapt(handleCronExpireBookings));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          return res.status(404).json({ error: 'Not found' });
        }
        return res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Karya server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
