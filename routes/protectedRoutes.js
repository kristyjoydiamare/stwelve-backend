const express = require("express");
const router = express.Router();

const { protect, adminOnly } = require("../middleware/authMiddleware");

// Test route: accessible to logged-in users
router.get("/profile", protect, (req, res) => {
    res.status(200).json({
        success: true,
        message: "You accessed a protected route successfully!",
        user: req.user
    });
});

// Test route: accessible to Admin users only
router.get("/admin", protect, adminOnly, (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome, Admin!"
    });
});

module.exports = router;
