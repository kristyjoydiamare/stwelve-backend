const couponService = require("../services/couponService");

exports.getAllCoupons = async (req, res) => {
    try {
        const coupons = await couponService.getAllCoupons();

        return res.status(200).json({
            success: true,
            coupons
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

exports.getCouponById = async (req, res) => {
    try {
        const coupon = await couponService.getCouponById(req.params.id);

        return res.status(200).json({
            success: true,
            coupon
        });
    } catch (error) {
        return res.status(404).json({
            success: false,
            message: error.message
        });
    }
};

exports.createCoupon = async (req, res) => {
    try {
        const coupon = await couponService.createCoupon(req.body);

        return res.status(201).json({
            success: true,
            message: "Coupon created successfully.",
            coupon
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

exports.updateCoupon = async (req, res) => {
    try {
        const coupon = await couponService.updateCoupon(
            req.params.id,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Coupon updated successfully.",
            coupon
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

exports.deleteCoupon = async (req, res) => {
    try {
        await couponService.deleteCoupon(req.params.id);

        return res.status(200).json({
            success: true,
            message: "Coupon deleted successfully."
        });
    } catch (error) {
        return res.status(404).json({
            success: false,
            message: error.message
        });
    }
};

exports.validateCoupon = async (req, res) => {
    try {
        const { code, orderAmount } = req.body;

        const result = await couponService.validateCoupon(
            code,
            orderAmount
        );

        return res.status(200).json({
            success: true,
            message: "Coupon applied successfully.",
            coupon: {
                code: result.coupon.code,
                discountType: result.coupon.discountType,
                discountValue: result.coupon.discountValue
            },
            discount: result.discount,
            finalAmount: result.finalAmount
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};
