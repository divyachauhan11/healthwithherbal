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

/** Time open requests get to finish before the process exits anyway. */
const SHUTDOWN_GRACE_MS = 10000;

async function start() {
  await connectDatabase();
  const server = app.listen(config.port, () =>
    console.log(`Healthwithherbal API listening on port ${config.port} (${config.nodeEnv})`),
  );
  for (const note of config.describeDisabledFeatures()) console.warn(`[config] ${note}`);

  // Bring stored ratings in line with approved reviews, then build the store
  // payload so the first visitor does not wait for it.
  syncAllProductRatings()
    .catch((error) => console.error("Initial ratings sync failed:", error.message))
    .then(warmStoreInit);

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
  // A bug outside a request handler leaves the process in an unknown state:
  // log it and exit so the process manager starts a clean instance.
  process.on("unhandledRejection", (reason) => {
    console.error("Unhandled promise rejection:", reason);
    shutdown("unhandledRejection", 1);
  });
  process.on("uncaughtException", (error) => {
    console.error("Uncaught exception:", error);
    shutdown("uncaughtException", 1);
  });
}

start().catch((error) => {
  console.error("Could not start the API:", error.message);
  process.exit(1);
});
