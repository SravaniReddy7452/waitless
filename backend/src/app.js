const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { env } = require("./config/env");
const apiRoutes = require("./routes");
const { notFound, errorHandler } = require("./middleware/errorHandler");

function createApp() {
  const app = express();

  // Security headers
  app.use(helmet());

  // Cross-origin access for the WaitLess frontend
  app.use(
    cors({
      origin(origin, callback) {
        // Allow requests with no origin (curl, Postman, same-origin)
        if (!origin) return callback(null, true);
        if (env.clientOrigins.includes(origin)) return callback(null, true);
        return callback(new Error(`Origin not allowed by CORS: ${origin}`));
      },
      credentials: true,
    })
  );

  // Body parsing
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // Root info endpoint
  app.get("/", (_req, res) => {
    res.status(200).json({
      success: true,
      name: "WaitLess API",
      version: "1.0.0",
      message: "Backend server is running. Check /api/health for database status.",
      healthEndpoint: "/api/health",
    });
  });

  // Mount REST API routes
  app.use("/api", apiRoutes);

  // 404 & global error handlers
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
