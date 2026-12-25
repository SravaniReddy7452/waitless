const mongoose = require("mongoose");
const { env } = require("./env");

mongoose.set("strictQuery", true);

/**
 * Connect to MongoDB using Mongoose 9 defaults.
 */
async function connectDB() {
  try {
    const conn = await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[DB] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error("[DB] MongoDB connection failed:", error.message);
    console.error(
      "[DB] Tip: Make sure local MongoDB is running, or update MONGODB_URI in your .env file with a MongoDB Atlas connection string."
    );
    throw error;
  }
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    console.log("[DB] MongoDB connection closed.");
  }
}

function getDBStatus() {
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  return states[mongoose.connection.readyState] || "unknown";
}

module.exports = { connectDB, disconnectDB, getDBStatus };
