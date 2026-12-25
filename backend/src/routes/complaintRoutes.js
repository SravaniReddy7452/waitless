const express = require("express");
const { protect } = require("../middleware/auth");
const {
  createComplaint,
  listMyComplaints,
} = require("../controllers/complaintController");

const router = express.Router();

router.use(protect);
router.post("/", createComplaint);
router.get("/mine", listMyComplaints);

module.exports = router;
