const validateCoupon = (req, res, next) => {
    const { code } = req.body;

    if (!code || typeof code !== "string" || !code.trim()) {
        return res.status(400).json({
            success: false,
            message: "Coupon code is required."
        });
    }

    if (code.trim().length > 30) {
        return res.status(400).json({
            success: false,
            message: "Coupon code cannot exceed 30 characters."
        });
    }

    next();
};

const validateCreateCoupon = (req, res, next) => {
    const {
        code,
        discountType,
        discountValue,
        usageLimit
    } = req.body;

    if (!code || typeof code !== "string" || !code.trim()) {
        return res.status(400).json({
            success: false,
            message: "Coupon code is required."
        });
    }

    if (!["Percentage", "Fixed"].includes(discountType)) {
        return res.status(400).json({
            success: false,
            message: "Invalid discount type."
        });
    }

    const value = Number(discountValue);

    if (!Number.isFinite(value) || value <= 0) {
        return res.status(400).json({
            success: false,
            message: "Discount value must be greater than zero."
        });
    }

    if (discountType === "Percentage" && value > 100) {
        return res.status(400).json({
            success: false,
            message: "Percentage discount cannot exceed 100%."
        });
    }

    if (
        usageLimit !== undefined &&
        (!Number.isInteger(Number(usageLimit)) || Number(usageLimit) < 1)
    ) {
        return res.status(400).json({
            success: false,
            message: "Usage limit must be a positive whole number."
        });
    }

    next();
};

module.exports = {
    validateCoupon,
    validateCreateCoupon
};
