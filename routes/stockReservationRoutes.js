const express = require("express");
const router = express.Router();
const StockReservation = require("../models/StockReservation");

const {
    protect,
    adminOnly
} = require("../middleware/authMiddleware");

// GET ALL STOCK RESERVATIONS (ADMIN)
router.get("/", protect, adminOnly, async (req, res) => {
    try {
        const reservations = await StockReservation.find()
            .populate("customer", "username name email")
            .populate("product", "name price")
            .populate("order")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            reservations
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve reservations.",
            error: error.message
        });
    }
});

// UPDATE RESERVATION STATUS (ADMIN)
router.put("/:id", protect, adminOnly, async (req, res) => {
    try {
        const allowedStatuses = [
            "Reserved",
            "Confirmed",
            "Released",
            "Expired"
        ];

        const { status } = req.body;

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid reservation status."
            });
        }

        const reservation = await StockReservation.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true, runValidators: true }
        )
            .populate("customer", "username name email")
            .populate("product", "name price");

        if (!reservation) {
            return res.status(404).json({
                success: false,
                message: "Reservation not found."
            });
        }

        res.json({
            success: true,
            message: "Reservation status updated successfully.",
            reservation
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to update reservation.",
            error: error.message
        });
    }
});

module.exports = router;
