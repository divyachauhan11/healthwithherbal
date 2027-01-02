const mongoose = require("mongoose");

// Report a configuration problem as a plain message instead of a stack trace.
let config;
try {
  config = require("./config");
} catch (error) {
  console.error(`Could not start the API: ${error.message}`);
  process.exit(1);
}
const app = require("./app");
const { connectDatabase } = require("./db");
const { syncAllProductRatings } = require("./utils/syncRatings");
const { warmStoreInit } = require("./services/storeInitService");
const { assertDatabaseMatchesMarket } = require("./services/storeMarket");
const Order = require("./models/Order");
const Payment = require("./models/Payment");
const { startPendingPaymentChecks } = require("./services/payuSettlement");

/** Time open requests get to finish before the process exits anyway. */
const SHUTDOWN_GRACE_MS = 10000;

async function start() {
  await connectDatabase();
  // The Indian and the international store each have their own database.
  await assertDatabaseMatchesMarket({ Order, Payment });
  const server = app.listen(config.port, () =>
    console.log(
      `Healthwithherbal API (${config.storeMarket} store, ${config.storeCurrency}) listening on port ${config.port} (${config.nodeEnv})`,
    ),
  );
  // Keep idle connections open longer than the proxies in front of the API
  // (the Next.js `/api` rewrite, nginx, a load balancer). With Node's 5 s
  // default the API closes a connection the proxy is about to reuse, and
  // that request fails with a 502 that works again on reload.
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  for (const note of config.describeDisabledFeatures()) console.warn(`[config] ${note}`);

  // Bring stored ratings in line with approved reviews, then build the store
  // payload so the first visitor does not wait for it.
  syncAllProductRatings()
    .catch((error) => console.error("Initial ratings sync failed:", error.message))
    .then(warmStoreInit);

  // A paid order must not stay pending because PayU's notification was lost.
  startPendingPaymentChecks();

  let shuttingDown = false;
  const shutdown = (signal, exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received; closing API server`);
    // Long-lived connections (order status streams, keep-alive sockets) would
    // otherwise keep `server.close` waiting forever.
    const forceExit = setTimeout(() => process.exit(exitCode || 1), SHUTDOWN_GRACE_MS);
    forceExit.unref();
    server.close(async () => {
      await mongoose.disconnect().catch(() => {});
      process.exit(exitCode);
    });
    server.closeIdleConnections?.();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  // A rejected background task (an email, a cache refresh) is logged and the
  // API keeps serving: restarting for it made every request fail until the
  // new process was up.
  process.on("unhandledRejection", (reason) => {
    console.error("Unhandled promise rejection:", reason);
  });
  // A thrown error outside a request handler leaves the process in an unknown
  // state: log it and exit so the process manager starts a clean instance.
  process.on("uncaughtException", (error) => {
    console.error("Uncaught exception:", error);
    shutdown("uncaughtException", 1);
  });
}

start().catch((error) => {
  console.error("Could not start the API:", error.message);
  process.exit(1);
});
