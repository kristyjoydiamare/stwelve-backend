const mongoose = require("mongoose");

exports.validateAddToCart = (req, res, next) => {
    const { productId, variationId, quantity } = req.body;

    if (
        !mongoose.Types.ObjectId.isValid(productId) ||
        !mongoose.Types.ObjectId.isValid(variationId)
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid product or variation ID."
        });
    }

    const parsedQuantity = Number(quantity);

    if (
        !Number.isInteger(parsedQuantity) ||
        parsedQuantity < 1 ||
        parsedQuantity > 20
    ) {
        return res.status(400).json({
            success: false,
            message: "Quantity must be between 1 and 20."
        });
    }

    next();
};

exports.validateUpdateCart = (req, res, next) => {
    const quantity = Number(req.body.quantity);

    if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 20
    ) {
        return res.status(400).json({
            success: false,
            message: "Quantity must be between 1 and 20."
        });
    }

    next();
};
