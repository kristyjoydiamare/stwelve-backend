const mongoose = require("mongoose");

const stockReservationSchema = new mongoose.Schema(
    {
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true
        },

        variationId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },

        quantity: {
            type: Number,
            required: true,
            min: 1
        },

        status: {
            type: String,
            enum: [
                "Reserved",
                "Confirmed",
                "Released",
                "Expired"
            ],
            default: "Reserved"
        },

        expiresAt: {
            type: Date,
            required: true
        },

        order: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            default: null
        }
    },
    { timestamps: true }
);

stockReservationSchema.index({ expiresAt: 1 });

module.exports = mongoose.model(
    "StockReservation",
    stockReservationSchema
);
