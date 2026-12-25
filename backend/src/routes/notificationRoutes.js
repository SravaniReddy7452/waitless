const express = require("express");
const { protect } = require("../middleware/auth");
const {
  listMyNotifications,
  markAsRead,
  markAllRead,
} = require("../controllers/notificationController");

const router = express.Router();

router.use(protect);
router.get("/", listMyNotifications);
router.patch("/read-all", markAllRead);
router.patch("/:id/read", markAsRead);

module.exports = router;
