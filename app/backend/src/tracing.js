// OpenTelemetry bootstrap. Loaded BEFORE the app with `node --require ./src/tracing.js`
// so that auto-instrumentation can patch express, http and pg.
// Traces are sent over OTLP/HTTP to the OpenTelemetry Collector, which forwards them to Tempo.
if (process.env.OTEL_ENABLED !== 'false') {
  const { NodeSDK } = require('@opentelemetry/sdk-node');
  const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
  const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');

  const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4318';

  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME || 'taskflow-backend',
    traceExporter: new OTLPTraceExporter({ url: `${endpoint}/v1/traces` }),
    instrumentations: [
      getNodeAutoInstrumentations({
        // fs spans are extremely noisy and add no value here
        '@opentelemetry/instrumentation-fs': { enabled: false },
      }),
    ],
  });

  sdk.start();

  // Flush pending spans on shutdown; the app's own handler (src/index.js) exits the process.
  const flush = () => sdk.shutdown().catch(() => {});
  process.on('SIGTERM', flush);
  process.on('SIGINT', flush);
}
