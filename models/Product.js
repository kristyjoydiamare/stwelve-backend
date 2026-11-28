const mongoose = require("mongoose");

// EACH SIZE AND COLOR COMBINATION HAS ITS OWN STOCK
const variationSchema = new mongoose.Schema(
    {
        size: {
            type: String,
            required: true,
            trim: true
        },
        color: {
            type: String,
            required: true,
            trim: true
        },
        stock: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: Number.isInteger,
                message: "Stock must be a whole number."
            }
        }
    },
    { _id: true }
);

const productSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            required: true
        },

        category: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            required: true
        },

        productType: {
            type: String,
            enum: ["Tops", "Shorts", "Footwear"],
            required: true
        },

        price: {
            type: Number,
            required: true,
            min: 0
        },

        // MULTIPLE SIZES, COLORS, AND STOCK QUANTITIES
        variations: {
            type: [variationSchema],
            default: []
        },

        // TOTAL STOCK IS CALCULATED FROM ALL VARIATIONS
        images: [
            {
                type: String
            }
        ],

        brand: {
            type: String,
            default: "STWELVE COLLECTION"
        },

        styleTags: [
            {
                type: String
            }
        ],

        status: {
            type: String,
            enum: ["Available", "Archived"],
            default: "Available"
        },

        isFeatured: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true }
    }
);

// AUTOMATICALLY CALCULATE TOTAL STOCK
productSchema.virtual("totalStock").get(function () {
    return (this.variations || []).reduce(
        (total, variation) => total + Number(variation.stock || 0),
        0
    );
});
module.exports = mongoose.model("Product", productSchema);
