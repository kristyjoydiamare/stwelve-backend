const express = require("express");
const router = express.Router();

const paymentController = require("../controllers/paymentController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// All payment routes require login and Admin access
router.use(protect, adminOnly);

// Get all payments
router.get("/", paymentController.getAllPayments);

// Get payment by order ID
router.get("/order/:orderId", paymentController.getPaymentByOrder);

// Update payment status
router.put("/:id/status", paymentController.updatePaymentStatus);

// Delete payment
router.delete("/:id", paymentController.deletePayment);

module.exports = router;
