// Prometheus metrics exposed on GET /metrics
const client = require('prom-client');

const register = new client.Registry();
register.setDefaultLabels({ app: 'taskflow-backend' });
client.collectDefaultMetrics({ register }); // CPU, memory, event-loop lag, GC ...

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const tasksCreatedTotal = new client.Counter({
  name: 'taskflow_tasks_created_total',
  help: 'Number of tasks created',
  labelNames: ['priority'],
  registers: [register],
});

// Business metric: current number of tasks per status (read from the DB at scrape time)
function registerTaskGauge(pool) {
  return new client.Gauge({
    name: 'taskflow_tasks',
    help: 'Current number of tasks by status',
    labelNames: ['status'],
    registers: [register],
    async collect() {
      try {
        const { rows } = await pool.query('SELECT status, COUNT(*)::int AS count FROM tasks GROUP BY status');
        this.reset();
        for (const s of ['todo', 'in_progress', 'done']) {
          const row = rows.find((r) => r.status === s);
          this.set({ status: s }, row ? row.count : 0);
        }
      } catch {
        // DB unavailable - keep the last values, readiness probe will report the problem
      }
    },
  });
}

// Express middleware recording latency + count for every request
function metricsMiddleware(req, res, next) {
  if (req.path === '/metrics') return next();
  const end = httpRequestDuration.startTimer();
  res.on('finish', () => {
    // Use the route template (/api/tasks/:id) not the raw URL to keep label cardinality low
    const route = req.route ? `${req.baseUrl}${req.route.path}` : 'unmatched';
    const labels = { method: req.method, route, status_code: res.statusCode };
    end(labels);
    httpRequestsTotal.inc(labels);
  });
  next();
}

module.exports = { register, metricsMiddleware, tasksCreatedTotal, registerTaskGauge };
