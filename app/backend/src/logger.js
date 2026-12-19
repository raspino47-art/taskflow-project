// Structured JSON logging with pino.
// Every log line carries `service` and (when inside a request) `trace_id`/`span_id`,
// which lets Grafana jump from a log line in Loki straight to the trace in Tempo.
const pino = require('pino');
const { trace } = require('@opentelemetry/api');

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  base: {
    service: process.env.OTEL_SERVICE_NAME || 'taskflow-backend',
    env: process.env.APP_ENV || 'local',
  },
  formatters: {
    // "level":"info" instead of "level":30 - easier to query in Loki
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  mixin() {
    const span = trace.getActiveSpan();
    if (!span) return {};
    const { traceId, spanId } = span.spanContext();
    return { trace_id: traceId, span_id: spanId };
  },
});

module.exports = logger;
