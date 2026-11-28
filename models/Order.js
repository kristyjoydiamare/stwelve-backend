const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true
    },

    variationId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },

    productName: {
        type: String,
        required: true
    },

    size: {
        type: String,
        required: true
    },

    color: {
        type: String,
        required: true
    },

    quantity: {
        type: Number,
        required: true,
        min: 1
    },

    price: {
        type: Number,
        required: true,
        min: 0
    },

    subtotal: {
        type: Number,
        required: true,
        min: 0
    }
});

const orderSchema = new mongoose.Schema(
    {
        orderNumber: {
            type: String,
            required: true,
            unique: true
        },

        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        items: {
            type: [orderItemSchema],
            required: true
        },

        shippingAddress: {
            fullName: {
                type: String,
                required: true
            },

            phone: {
                type: String,
                required: true
            },

            address: {
                type: String,
                required: true
            },

            city: {
                type: String,
                required: true
            },

            postalCode: {
                type: String,
                required: true
            }
        },

        paymentMethod: {
            type: String,
            enum: [
                "Cash on Delivery",
                "GCash",
                "Bank Transfer",
                "Maya"
            ],
            required: true
        },

        paymentStatus: {
            type: String,
            enum: [
                "Pending",
                "Paid",
                "Failed",
                "Refunded"
            ],
            default: "Pending"
        },

        orderStatus: {
            type: String,
            enum: [
                "Pending",
                "Confirmed",
                "Processing",
                "Shipped",
                "Delivered",
                "Cancelled"
            ],
            default: "Pending"
        },

        // ORIGINAL ORDER SUBTOTAL
        subtotalAmount: {
            type: Number,
            required: true,
            min: 0,
            default: 0
        },

        // APPLIED COUPON
        couponId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Coupon",
            default: null
        },

        couponCode: {
            type: String,
            default: ""
        },

        // TOTAL DISCOUNT RECEIVED
        discountAmount: {
            type: Number,
            default: 0,
            min: 0
        },

        // FINAL AMOUNT AFTER DISCOUNT
        totalAmount: {
            type: Number,
            required: true,
            min: 0
        },

        stockDeducted: {
            type: Boolean,
            default: false
        },

        stockRestored: {
            type: Boolean,
            default: false
        },

        notes: {
            type: String,
            default: ""
        },

        // SOFT DELETE
        isDeleted: {
            type: Boolean,
            default: false
        },

        deletedAt: {
            type: Date,
            default: null
        },

        deletedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Order", orderSchema);
