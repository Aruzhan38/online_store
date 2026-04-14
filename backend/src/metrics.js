const client = require('prom-client');

const register = new client.Registry();

let metricsRegistered = false;

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests processed by the backend',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
  registers: [register],
});

const ordersCreatedTotal = new client.Counter({
  name: 'orders_created_total',
  help: 'Total number of successfully created orders',
  registers: [register],
});

function registerMetrics() {
  if (metricsRegistered) {
    return;
  }

  client.collectDefaultMetrics({ register });
  metricsRegistered = true;
}

function resolveRoute(req) {
  if (req.route && req.route.path) {
    return req.baseUrl ? `${req.baseUrl}${req.route.path}` : req.route.path;
  }

  return req.baseUrl || req.path || 'unknown';
}

function metricsMiddleware(req, res, next) {
  const endTimer = httpRequestDurationSeconds.startTimer();

  res.on('finish', () => {
    const labels = {
      method: req.method,
      route: resolveRoute(req),
      status_code: String(res.statusCode),
    };

    httpRequestsTotal.inc(labels);
    endTimer(labels);
  });

  next();
}

async function metricsEndpoint(req, res) {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
}

function incrementOrdersCreated() {
  ordersCreatedTotal.inc();
}

module.exports = {
  httpRequestsTotal,
  httpRequestDurationSeconds,
  ordersCreatedTotal,
  registerMetrics,
  metricsMiddleware,
  metricsEndpoint,
  incrementOrdersCreated,
};
