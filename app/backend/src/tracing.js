// OpenTelemetry bootstrap. Loaded BEFORE the application.
// Traces are exported to the OpenTelemetry Collector.

if (process.env.OTEL_ENABLED !== 'false') {
  const { NodeSDK } = require('@opentelemetry/sdk-node');

  const { HttpInstrumentation } =
    require('@opentelemetry/instrumentation-http');

  const { ExpressInstrumentation } =
    require('@opentelemetry/instrumentation-express');

  const { PgInstrumentation } =
    require('@opentelemetry/instrumentation-pg');

  const { OTLPTraceExporter } =
    require('@opentelemetry/exporter-trace-otlp-http');

  const endpoint =
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
    'http://localhost:4318';

  const sdk = new NodeSDK({
    serviceName:
      process.env.OTEL_SERVICE_NAME || 'taskflow-backend',

    traceExporter: new OTLPTraceExporter({
      url: `${endpoint}/v1/traces`,
    }),

    instrumentations: [
      new HttpInstrumentation({
        ignoreIncomingRequestHook: (request) => {
          const path = (request.url || '').split('?')[0];
          return ['/healthz', '/readyz'].includes(path);
        },
      }),
      new ExpressInstrumentation(),
      new PgInstrumentation(),
    ],
  });

  sdk.start();

  const flush = () => sdk.shutdown().catch(() => {});

  process.on('SIGTERM', flush);
  process.on('SIGINT', flush);
}
