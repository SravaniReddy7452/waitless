const http = require("http");
const { env, assertRequiredEnv } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const { initSocket } = require("./config/socket");
const createApp = require("./app");

let server;

async function startServer() {
  assertRequiredEnv();
  await connectDB();

  const app = createApp();
  server = http.createServer(app);
  initSocket(server);

  server.listen(env.port, () => {
    console.log(`[SERVER] WaitLess API & Socket.IO listening on http://localhost:${env.port} (${env.nodeEnv})`);
    console.log(`[SERVER] Health check: http://localhost:${env.port}/api/health`);
  });
}

async function shutdown(signal) {
  console.log(`\n[SERVER] Received ${signal}. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  } else {
    await disconnectDB();
    process.exit(0);
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer().catch((error) => {
  console.error("[SERVER] Failed to start:", error.message);
  process.exit(1);
});
