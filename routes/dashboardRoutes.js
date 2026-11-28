const express = require("express");
const router = express.Router();

const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");

const { protect, adminOnly } = require("../middleware/authMiddleware");

router.get("/stats", protect, adminOnly, async (req, res) => {
    try {
        const totalProducts = await Product.countDocuments();

        const totalCustomers = await User.countDocuments({
            role: "Customer"
        });

        const totalOrders = await Order.countDocuments();

        const sales = await Order.aggregate([
            {
                $match: {
                    orderStatus: { $ne: "Cancelled" }
                }
            },
            {
                $group: {
                    _id: null,
                    total: { $sum: "$totalAmount" }
                }
            }
        ]);

        res.status(200).json({
            success: true,
            stats: {
                totalProducts,
                totalCustomers,
                totalOrders,
                totalSales: sales.length > 0 ? sales[0].total : 0
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to load dashboard statistics.",
            error: error.message
        });
    }
});

module.exports = router;
