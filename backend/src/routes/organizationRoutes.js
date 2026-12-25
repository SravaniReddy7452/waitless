const express = require("express");
const { protect, authorize } = require("../middleware/auth");
const {
  listOrganizations,
  getMyOrganizations,
  getOrganizationDetails,
  getOrganizationOverview,
  createOrganization,
  updateOrganization,
  createDepartment,
  createService,
  createCounter,
} = require("../controllers/organizationController");

const router = express.Router();

// Public
router.get("/", listOrganizations);

// Authenticated owner/admin routes (must come before /:id)
router.get("/mine", protect, authorize("owner", "admin"), getMyOrganizations);
router.post("/", protect, authorize("owner", "admin"), createOrganization);

// Public detail route
router.get("/:id", getOrganizationDetails);

// Organization management routes
router.get("/:id/overview", protect, authorize("owner", "admin"), getOrganizationOverview);
router.patch("/:id", protect, authorize("owner", "admin"), updateOrganization);
router.post("/:id/departments", protect, authorize("owner", "admin"), createDepartment);
router.post("/:id/services", protect, authorize("owner", "admin"), createService);
router.post("/:id/counters", protect, authorize("owner", "admin"), createCounter);

module.exports = router;
