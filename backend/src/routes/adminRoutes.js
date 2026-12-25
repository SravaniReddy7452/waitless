const express = require("express");
const { protect, authorize } = require("../middleware/auth");
const {
  getAdminOverview,
  listAllOrganizations,
  updateOrganizationApproval,
  listUsers,
  listComplaints,
  updateComplaintStatus,
} = require("../controllers/adminController");

const router = express.Router();

router.use(protect, authorize("admin"));
router.get("/overview", getAdminOverview);
router.get("/organizations", listAllOrganizations);
router.patch("/organizations/:id/approval", updateOrganizationApproval);
router.get("/users", listUsers);
router.get("/complaints", listComplaints);
router.patch("/complaints/:id", updateComplaintStatus);

module.exports = router;
