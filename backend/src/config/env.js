const path = require("path");
const dotenv = require("dotenv");

// Load root .env file regardless of current working directory
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const rawClientUrls = process.env.CLIENT_URL || "http://127.0.0.1:5500";
const allowedOrigins = rawClientUrls
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Include common localhost Live Server alias during development
if ((process.env.NODE_ENV || "development") === "development") {
  ["http://127.0.0.1:5500", "http://localhost:5500"].forEach((origin) => {
    if (!allowedOrigins.includes(origin)) allowedOrigins.push(origin);
  });
}

const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/waitless",
  clientOrigins: allowedOrigins,
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
};

function assertRequiredEnv() {
  if (!env.jwtSecret) {
    throw new Error(
      "JWT_SECRET is missing. Please configure it in your .env file before starting the server."
    );
  }
}

module.exports = { env, assertRequiredEnv };
