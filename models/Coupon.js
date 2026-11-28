
const mongoose = require("mongoose");

// COUPON USAGE HISTORY
const couponUsageSchema = new mongoose.Schema({
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    order: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Order",
        required: true
    },

    orderNumber: {
        type: String,
        required: true
    },

    discountAmount: {
        type: Number,
        required: true,
        min: 0
    },

    usedAt: {
        type: Date,
        default: Date.now
    }
});

const couponSchema = new mongoose.Schema(
    {
        code: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true
        },

        description: {
            type: String,
            default: ""
        },

        discountType: {
            type: String,
            enum: ["Percentage", "Fixed"],
            required: true
        },

        discountValue: {
            type: Number,
            required: true,
            min: 0
        },

        minimumOrderAmount: {
            type: Number,
            default: 0,
            min: 0
        },

        maximumDiscount: {
            type: Number,
            default: null,
            min: 0
        },

        usageLimit: {
            type: Number,
            default: null,
            min: 1
        },

        usageCount: {
            type: Number,
            default: 0,
            min: 0
        },

        // CUSTOMER COUPON USAGE HISTORY
        usages: {
            type: [couponUsageSchema],
            default: []
        },

        startDate: {
            type: Date,
            default: Date.now
        },

        expiryDate: {
            type: Date,
            default: null
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Coupon", couponSchema);
