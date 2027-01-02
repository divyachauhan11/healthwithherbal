const path = require("node:path");
const fs = require("node:fs");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");
const config = require("./config");
const productRoutes = require("./routes/productRoutes");
const { clearProductFacetCache } = productRoutes;
const orderRoutes = require("./routes/orderRoutes");
const adminRoutes = require("./routes/adminRoutes");
const storeRoutes = require("./routes/storeRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const contactRoutes = require("./routes/contactRoutes");
const { errorHandler } = require("./middleware/errorHandler");
const { invalidateStoreInit } = require("./services/storeInitService");

const app = express();
app.disable("x-powered-by");
// Read the visitor's IP from X-Forwarded-For when the API runs behind a
// reverse proxy; rate limits are per IP and would otherwise be shared by all.
app.set("trust proxy", config.trustProxy);
// `?a[b]=c` must not become an object: route handlers pass query values into
// MongoDB filters, where an object would be read as a query operator.
app.set("query parser", "simple");

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);
app.use(
  cors({
    origin: config.webOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
  }),
);
app.use(
  compression({
    // Server-sent event streams must reach the browser unbuffered.
    filter: (req, res) =>
      !String(res.getHeader("Content-Type") || "").startsWith("text/event-stream") &&
      compression.filter(req, res),
  }),
);
// Blog posts allow up to 50,000 characters of content; leave room for UTF-8
// encoding and the rest of the JSON payload while still bounding request size.
app.use(express.json({ limit: "256kb" }));
app.use(express.urlencoded({ extended: false, limit: "32kb" }));

const uploadsDir = path.join(__dirname, "../uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use("/uploads", express.static(uploadsDir));

// Liveness and readiness in one: 503 while MongoDB is not connected, so a load
// balancer or uptime monitor sees a database outage.
app.get("/api/health", (req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? "ok" : "degraded",
    service: "healthwithherbal-api",
    database: databaseReady ? "connected" : "disconnected",
  });
});
// While MongoDB is unreachable every query would hang and then fail. Answer
// straight away with a clear, retryable 503 instead of a late generic 500.
app.use("/api", (req, res, next) => {
  if (mongoose.connection.readyState === 1) return next();
  res.set("Retry-After", "5");
  res.status(503).json({
    error: "The store is temporarily unavailable. Please try again in a moment.",
  });
});
app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/store", storeRoutes);
app.use("/api", storeRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use(
  "/api/admin",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    // The portal refreshes the open page every 30 s and loads several lists
    // per page; 120 was reached by leaving one page open, after which every
    // request failed until the window ended.
    limit: 900,
    message: { error: "Too many requests from this address. Please wait a few minutes and try again." },
    // Sign-in has its own stricter limiter (see adminAuthRoutes); session
    // checks and media-upload retries are not throttled here.
    skip: (req) =>
      req.path === "/auth/login" ||
      req.path === "/auth/session" ||
      req.path === "/upload",
    standardHeaders: "draft-7",
    legacyHeaders: false,
  }),
  // Any successful admin write may change what the storefront shows, so drop
  // the cached store payload instead of waiting for it to expire.
  (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
      res.on("finish", () => {
        if (res.statusCode < 400) {
          invalidateStoreInit();
          clearProductFacetCache();
        }
      });
    }
    next();
  },
  adminRoutes,
);
app.use((req, res) => res.status(404).json({ error: "Route not found." }));
app.use(errorHandler);

module.exports = app;
