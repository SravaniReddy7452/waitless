const { getDBStatus } = require("../config/db");
const { env } = require("../config/env");
const Organization = require("../models/Organization");
const Appointment = require("../models/Appointment");
const QueueToken = require("../models/QueueToken");
const Service = require("../models/Service");
const asyncHandler = require("../utils/asyncHandler");

function getHealth(_req, res) {
  const dbStatus = getDBStatus();
  const isHealthy = dbStatus === "connected";

  res.status(200).json({
    success: true,
    service: "WaitLess API",
    environment: env.nodeEnv,
    status: isHealthy ? "ok" : "degraded",
    database: {
      status: dbStatus,
      connected: isHealthy,
    },
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}

/**
 * GET /api/public/stats
 * Public live aggregate counts for the landing page (no personal data exposed).
 */
const getPublicStats = asyncHandler(async (_req, res) => {
  if (getDBStatus() !== "connected") {
    return res.status(503).json({
      success: false,
      message: "Database is currently disconnected.",
    });
  }

  const [approvedOrganizations, activeServices, totalAppointments, activeQueues] =
    await Promise.all([
      Organization.countDocuments({ approvalStatus: "approved", isActive: true }),
      Service.countDocuments({ isActive: true }),
      Appointment.countDocuments(),
      QueueToken.countDocuments({ status: { $in: ["waiting", "called", "serving"] } }),
    ]);

  return res.status(200).json({
    success: true,
    stats: {
      approvedOrganizations,
      activeServices,
      totalAppointments,
      activeQueues,
    },
  });
});

module.exports = { getHealth, getPublicStats };
