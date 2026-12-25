const express = require("express");
const { protect, authorize } = require("../middleware/auth");
const {
  getAvailableSlots,
  createAppointment,
  getMyAppointments,
  getOrganizationAppointments,
  cancelAppointment,
} = require("../controllers/appointmentController");

const router = express.Router();

router.get("/slots", getAvailableSlots);
router.post("/", protect, createAppointment);
router.get("/mine", protect, getMyAppointments);
router.get(
  "/organization/:orgId",
  protect,
  authorize("staff", "owner", "admin"),
  getOrganizationAppointments
);
router.patch("/:id/cancel", protect, cancelAppointment);

module.exports = router;
