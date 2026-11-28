const mongoose = require("mongoose");

const inventorySchema = new mongoose.Schema(
    {
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true
        },

        size: {
            type: String,
            required: true,
            uppercase: true,
            trim: true
        },

        color: {
            type: String,
            required: true,
            trim: true
        },

        quantity: {
            type: Number,
            required: true,
            default: 0,
            min: 0
        },

        lowStockThreshold: {
            type: Number,
            default: 5,
            min: 0
        },

        sku: {
            type: String,
            unique: true,
            sparse: true,
            trim: true
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate product-size-color combinations
inventorySchema.index(
    { product: 1, size: 1, color: 1 },
    { unique: true }
);

module.exports = mongoose.model("Inventory", inventorySchema);
