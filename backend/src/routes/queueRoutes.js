const express = require("express");
const { protect, authorize } = require("../middleware/auth");
const {
  trackToken,
  getDepartmentQueue,
  callNextToken,
  updateTokenStatus,
} = require("../controllers/queueController");

const router = express.Router();

router.get("/tokens/:tokenId", protect, trackToken);
router.get(
  "/department/:departmentId",
  protect,
  authorize("staff", "owner", "admin"),
  getDepartmentQueue
);
router.post(
  "/department/:departmentId/call-next",
  protect,
  authorize("staff", "owner", "admin"),
  callNextToken
);
router.patch(
  "/tokens/:tokenId/status",
  protect,
  authorize("staff", "owner", "admin"),
  updateTokenStatus
);

module.exports = router;
