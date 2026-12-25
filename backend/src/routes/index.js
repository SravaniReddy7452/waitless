const express = require("express");
const healthRoutes = require("./healthRoutes");
const authRoutes = require("./authRoutes");
const organizationRoutes = require("./organizationRoutes");
const appointmentRoutes = require("./appointmentRoutes");
const queueRoutes = require("./queueRoutes");
const notificationRoutes = require("./notificationRoutes");
const complaintRoutes = require("./complaintRoutes");
const adminRoutes = require("./adminRoutes");
const { getPublicStats } = require("../controllers/healthController");

const router = express.Router();

router.use("/health", healthRoutes);
router.get("/public/stats", getPublicStats);
router.use("/auth", authRoutes);
router.use("/organizations", organizationRoutes);
router.use("/appointments", appointmentRoutes);
router.use("/queue", queueRoutes);
router.use("/notifications", notificationRoutes);
router.use("/complaints", complaintRoutes);
router.use("/admin", adminRoutes);

module.exports = router;
