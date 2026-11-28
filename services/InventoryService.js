const mongoose = require("mongoose");
const Product = require("../models/Product");

class InventoryService {
    static async checkStock(productId, variationId, quantity) {
        if (
            !mongoose.Types.ObjectId.isValid(productId) ||
            !mongoose.Types.ObjectId.isValid(variationId)
        ) {
            throw new Error("Invalid product or variation ID.");
        }

        const product = await Product.findOne({
            _id: productId,
            status: "Available"
        });

        if (!product) {
            throw new Error("Product is unavailable.");
        }

        const variation = product.variations.id(variationId);

        if (!variation) {
            throw new Error("Product variation not found.");
        }

        if (variation.stock < quantity) {
            throw new Error(
                `Only ${variation.stock} item(s) available.`
            );
        }

        return {
            product,
            variation,
            availableStock: variation.stock
        };
    }

    static async deductStock(
        productId,
        variationId,
        quantity,
        session = null
    ) {
        const options = session ? { session } : {};

        const result = await Product.updateOne(
            {
                _id: productId,
                status: "Available",
                variations: {
                    $elemMatch: {
                        _id: variationId,
                        stock: { $gte: quantity }
                    }
                }
            },
            {
                $inc: {
                    "variations.$.stock": -quantity
                }
            },
            options
        );

        if (result.modifiedCount !== 1) {
            throw new Error(
                "Unable to deduct stock. Please check availability."
            );
        }

        return true;
    }

    static async restoreStock(
        productId,
        variationId,
        quantity,
        session = null
    ) {
        const options = session ? { session } : {};

        const result = await Product.updateOne(
            {
                _id: productId,
                "variations._id": variationId
            },
            {
                $inc: {
                    "variations.$.stock": quantity
                }
            },
            options
        );

        if (result.modifiedCount !== 1) {
            throw new Error("Unable to restore product stock.");
        }

        return true;
    }
}

module.exports = InventoryService;
