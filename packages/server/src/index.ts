import express from 'express';
import expressWs from 'express-ws';
import cron from 'node-cron';
import { RealtimeServer } from './realtime/server';
import { WebhookManager } from './webhooks/manager';
import { JobScheduler } from './jobs/scheduler';
import { requireApiKey, rateLimit, validateWebhookUrl } from './security';

const port = process.env.PORT || 3000;

// Initialize express-ws to enable WebSocket support. Use the returned
// instance's `app` so the `.ws()` method is properly typed.
const { app } = expressWs(express());

// Middleware
app.use(express.json({ limit: '256kb' }));

// Basic rate limiting on all routes (SSRF/abuse mitigation, audit #5)
app.use(rateLimit({ windowMs: 60_000, max: 120 }));

// Initialize real-time server
const realtime = new RealtimeServer(app);

// Initialize webhooks
const webhooks = new WebhookManager();

// Initialize job scheduler
const scheduler = new JobScheduler();

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// WebSocket endpoint for real-time sync
app.ws('/ws', (ws, req) => {
  realtime.handleConnection(ws, req);
});

// Webhook endpoints (authenticated)
app.post('/webhooks/register', requireApiKey, (req, res) => {
  const { event, url, retryPolicy } = req.body ?? {};

  if (typeof event !== 'string' || event.trim() === '') {
    res.status(400).json({ error: 'A webhook event type is required.' });
    return;
  }

  // SSRF guard: reject internal/loopback/metadata targets (audit #5)
  const urlError = validateWebhookUrl(url);
  if (urlError) {
    res.status(400).json({ error: urlError });
    return;
  }

  const id = webhooks.register(event as any, url, retryPolicy);
  res.json({ success: true, id });
});

app.delete('/webhooks/:id', requireApiKey, (req, res) => {
  const removed = webhooks.unregister(req.params.id);
  res.json({ success: removed });
});

app.post('/events', requireApiKey, (req, res) => {
  const event = req.body ?? {};
  if (typeof event.type !== 'string' || event.type.trim() === '') {
    res.status(400).json({ error: 'An event type is required.' });
    return;
  }
  const id = webhooks.emit(event.type, event);
  res.json({ success: true, id });
});

// Job endpoints (authenticated)
app.post('/jobs/schedule', requireApiKey, (req, res) => {
  const { name, cron: cronExpression } = req.body ?? {};

  if (typeof name !== 'string' || name.trim() === '') {
    res.status(400).json({ error: 'A job name is required.' });
    return;
  }

  // Validate the cron string before scheduling (audit #5)
  if (typeof cronExpression !== 'string' || !cron.validate(cronExpression)) {
    res.status(400).json({ error: 'A valid cron expression is required.' });
    return;
  }

  // Handlers cannot be supplied over HTTP; schedule a logging no-op so the
  // endpoint never executes attacker-supplied code or crashes on undefined.
  const id = scheduler.schedule(name, cronExpression, () => {
    console.log(`Job "${name}" fired (no handler bound via API).`);
  });
  res.json({ success: true, id });
});

// Start server
const server = app.listen(port, () => {
  console.log(`VereinsKalender server listening on port ${port}`);
  scheduler.start();
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  scheduler.stop();
  realtime.close();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
