const express = require("express");
const router = express.Router();

const Notification = require("../models/Notification");
const { protect } = require("../middleware/authMiddleware");

// GET CUSTOMER NOTIFICATIONS
router.get("/", protect, async (req, res) => {
    try {
        const userId = req.user.id;

        const notifications = await Notification.find({
            recipient: userId
        }).sort({ createdAt: -1 });

        const unreadCount = await Notification.countDocuments({
            recipient: userId,
            isRead: false
        });

        res.json({
            success: true,
            unreadCount,
            notifications
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to load notifications."
        });
    }
});

// MARK ONE NOTIFICATION AS READ
router.patch("/:id/read", protect, async (req, res) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                recipient: req.user.id
            },
            {
                isRead: true
            },
            {
                new: true
            }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        res.json({
            success: true,
            message: "Notification marked as read.",
            notification
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update notification."
        });
    }
});

// MARK ALL NOTIFICATIONS AS READ
router.patch("/read-all", protect, async (req, res) => {
    try {
        await Notification.updateMany(
            {
                recipient: req.user.id,
                isRead: false
            },
            {
                isRead: true
            }
        );

        res.json({
            success: true,
            message: "All notifications marked as read."
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update notifications."
        });
    }
});

module.exports = router;
