const express = require("express");
const router = express.Router();

const couponController = require("../controllers/couponController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// All coupon routes require authentication
router.use(protect);

// Customers can validate coupons
router.post("/validate", couponController.validateCoupon);

// Admin-only coupon management
router.get("/", adminOnly, couponController.getAllCoupons);
router.get("/:id", adminOnly, couponController.getCouponById);
router.post("/", adminOnly, couponController.createCoupon);
router.put("/:id", adminOnly, couponController.updateCoupon);
router.delete("/:id", adminOnly, couponController.deleteCoupon);

module.exports = router;
