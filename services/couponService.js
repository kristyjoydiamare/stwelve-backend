const Coupon = require("../models/Coupon");

class CouponService {
    async getAllCoupons() {
        return Coupon.find().sort({ createdAt: -1 });
    }

    async getCouponById(id) {
        const coupon = await Coupon.findById(id);

        if (!coupon) {
            throw new Error("Coupon not found.");
        }

        return coupon;
    }

    async createCoupon(data) {
        const code = String(data.code || "").trim().toUpperCase();

        if (!code) {
            throw new Error("Coupon code is required.");
        }

        if (!["Percentage", "Fixed"].includes(data.discountType)) {
            throw new Error("Invalid discount type.");
        }

        const discountValue = Number(data.discountValue);

        if (!Number.isFinite(discountValue) || discountValue <= 0) {
            throw new Error("Discount value must be greater than zero.");
        }

        if (data.discountType === "Percentage" && discountValue > 100) {
            throw new Error("Percentage discount cannot exceed 100.");
        }

        const existing = await Coupon.findOne({ code });

        if (existing) {
            throw new Error("Coupon code already exists.");
        }

        return Coupon.create({
            ...data,
            code,
            discountValue
        });
    }

    async updateCoupon(id, data) {
        if (data.code) {
            data.code = String(data.code).trim().toUpperCase();
        }

        const coupon = await Coupon.findByIdAndUpdate(
            id,
            data,
            { new: true, runValidators: true }
        );

        if (!coupon) {
            throw new Error("Coupon not found.");
        }

        return coupon;
    }

    async deleteCoupon(id) {
        const coupon = await Coupon.findByIdAndDelete(id);

        if (!coupon) {
            throw new Error("Coupon not found.");
        }

        return coupon;
    }

    async validateCoupon(code, orderAmount) {
        const normalizedCode = String(code || "").trim().toUpperCase();
        const amount = Number(orderAmount);

        if (!normalizedCode) {
            throw new Error("Please enter a coupon code.");
        }

        if (!Number.isFinite(amount) || amount < 0) {
            throw new Error("Invalid order amount.");
        }

        const coupon = await Coupon.findOne({
            code: normalizedCode,
            isActive: true
        });

        if (!coupon) {
            throw new Error("Invalid or inactive coupon.");
        }

        const now = new Date();

        if (coupon.startDate && now < coupon.startDate) {
            throw new Error("This coupon is not yet available.");
        }

        if (coupon.expiryDate && now > coupon.expiryDate) {
            throw new Error("This coupon has expired.");
        }

        if (
            coupon.usageLimit !== null &&
            coupon.usageCount >= coupon.usageLimit
        ) {
            throw new Error("Coupon usage limit reached.");
        }

        if (amount < coupon.minimumOrderAmount) {
            throw new Error(
                `Minimum order amount is ₱${coupon.minimumOrderAmount}.`
            );
        }

        let discount = 0;

        if (coupon.discountType === "Percentage") {
            discount = amount * (coupon.discountValue / 100);

            if (coupon.maximumDiscount !== null) {
                discount = Math.min(discount, coupon.maximumDiscount);
            }
        } else {
            discount = coupon.discountValue;
        }

        discount = Math.min(discount, amount);

        return {
            coupon,
            discount: Number(discount.toFixed(2)),
            finalAmount: Number((amount - discount).toFixed(2))
        };
    }
}

module.exports = new CouponService();
