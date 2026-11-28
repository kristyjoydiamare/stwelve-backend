const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
    {
        order: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            required: true
        },

        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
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

        amount: {
            type: Number,
            required: true,
            min: 0
        },

        transactionReference: {
            type: String,
            default: ""
        },

        status: {
            type: String,
            enum: [
                "Pending",
                "Paid",
                "Failed",
                "Refunded"
            ],
            default: "Pending"
        },

        // MAYA CHECKOUT INFORMATION
        provider: {
            type: String,
            enum: ["Maya"],
            default: undefined
        },

        checkoutId: {
            type: String,
            default: ""
        },

        requestReferenceNumber: {
            type: String,
            default: undefined
        },

        checkoutUrl: {
            type: String,
            default: ""
        },

        checkoutStatus: {
            type: String,
            enum: [
                "Created",
                "Pending",
                "Paid",
                "Failed",
                "Cancelled",
                "Expired"
            ],
            default: undefined
        },

        providerTransactionId: {
            type: String,
            default: ""
        },

        processedWebhookEvents: {
            type: [String],
            default: []
        },

        paymentDate: {
            type: Date,
            default: null
        },

        notes: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

// Unique Maya checkout reference number
paymentSchema.index(
    { requestReferenceNumber: 1 },
    {
        unique: true,
        sparse: true
    }
);

module.exports = mongoose.model("Payment", paymentSchema);
