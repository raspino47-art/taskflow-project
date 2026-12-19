const os = require('os');
const express = require('express');
const helmet = require('helmet');
const pinoHttp = require('pino-http');

const logger = require('./logger');
const db = require('./db');
const { register, metricsMiddleware, registerTaskGauge } = require('./metrics');
const tasksRouter = require('./routes/tasks');

const app = express();
registerTaskGauge(db.pool);

app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(
  pinoHttp({
    logger,
    // keep probe and scrape noise out of Loki
    autoLogging: { ignore: (req) => ['/healthz', '/readyz', '/metrics'].includes(req.url) },
  }),
);
app.use(metricsMiddleware);

// --- Operational endpoints -------------------------------------------------
// Liveness: the process is up
app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

// Readiness: we can serve traffic (database reachable)
app.get('/readyz', async (req, res) => {
  try {
    await db.ping();
    res.json({ status: 'ready' });
  } catch (err) {
    req.log.warn({ err: err.message }, 'readiness check failed');
    res.status(503).json({ status: 'unavailable', reason: 'database unreachable' });
  }
});

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

// Shown in the UI footer - handy to watch load-balancing across pods in Kubernetes
app.get('/api/info', (req, res) =>
  res.json({
    service: 'taskflow-backend',
    version: process.env.APP_VERSION || 'dev',
    environment: process.env.APP_ENV || 'local',
    hostname: os.hostname(),
    uptime_seconds: Math.round(process.uptime()),
  }),
);

// --- Business API ----------------------------------------------------------
app.use('/api/tasks', tasksRouter);

// Deliberately slow / failing endpoint so students can trigger alerts and see traces
app.get('/api/chaos', async (req, res) => {
  const delay = Math.min(Number(req.query.delay_ms) || 0, 5000);
  await new Promise((r) => setTimeout(r, delay));
  if (Math.random() < Number(req.query.error_rate || 0)) {
    req.log.error('chaos endpoint injected failure');
    return res.status(500).json({ error: 'injected failure' });
  }
  res.json({ ok: true, delay_ms: delay });
});

app.use((req, res) => res.status(404).json({ errors: ['not found'] }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ errors: ['invalid JSON body'] });
  req.log.error({ err }, 'unhandled error');
  res.status(500).json({ errors: ['internal server error'] });
});

// --- Start-up --------------------------------------------------------------
async function start() {
  const port = Number(process.env.PORT || 3000);
  // Retry migrations so the API survives starting before the database is ready
  for (let attempt = 1; ; attempt++) {
    try {
      await db.migrate();
      break;
    } catch (err) {
      if (attempt >= 10) throw err;
      logger.warn({ attempt, err: err.message }, 'database not ready, retrying in 3s');
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  const server = app.listen(port, () => logger.info({ port }, 'taskflow-backend listening'));

  const shutdown = (signal) => {
    logger.info({ signal }, 'shutting down gracefully');
    server.close(() => db.pool.end().then(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

if (require.main === module) {
  start().catch((err) => {
    logger.fatal({ err }, 'failed to start');
    process.exit(1);
  });
}

module.exports = app;
