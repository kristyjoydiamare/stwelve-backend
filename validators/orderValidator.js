const mongoose = require("mongoose");

const allowedPayments = [
    "Cash on Delivery",
    "GCash",
    "Bank Transfer"
];

exports.validateCreateOrder = (req, res, next) => {
    const { items, shippingAddress, paymentMethod } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
            success: false,
            message: "Your cart is empty."
        });
    }

    if (items.length > 50) {
        return res.status(400).json({
            success: false,
            message: "Too many items in one order."
        });
    }

    for (const item of items) {
        const productId = item.product || item.productId;
        const variationId = item.variationId;
        const quantity = Number(item.quantity);

        if (
            !mongoose.Types.ObjectId.isValid(productId) ||
            !mongoose.Types.ObjectId.isValid(variationId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid product or variation ID."
            });
        }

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
    }

    const requiredFields = [
        "fullName",
        "phone",
        "address",
        "city",
        "postalCode"
    ];

    if (
        !shippingAddress ||
        requiredFields.some(
            field => !String(shippingAddress[field] || "").trim()
        )
    ) {
        return res.status(400).json({
            success: false,
            message: "Please complete all shipping information."
        });
    }

    if (!allowedPayments.includes(paymentMethod)) {
        return res.status(400).json({
            success: false,
            message: "Invalid payment method."
        });
    }

    next();
};
