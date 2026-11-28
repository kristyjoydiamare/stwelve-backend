const express = require("express");
const router = express.Router();

const aiController = require("../controllers/aiController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// Customer and Admin: product recommendations
router.get(
    "/recommendations",
    protect,
    aiController.getRecommendations
);

// Customer and Admin: outfit generator
router.post(
    "/outfit",
    protect,
    aiController.generateOutfit
);

// Customer: personalized shopping
router.get(
    "/personalized",
    protect,
    aiController.getPersonalizedRecommendations
);

// Admin only: sales prediction
router.get(
    "/sales-prediction",
    protect,
    adminOnly,
    aiController.getSalesPrediction
);

// Admin only: product description generator
router.post(
    "/generate-description",
    protect,
    adminOnly,
    aiController.generateDescription
);

module.exports = router;
