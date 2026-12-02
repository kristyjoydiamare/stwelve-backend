const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");

const router = express.Router();
const Coupon = require("../models/Coupon");
const Order = require("../models/Order");
const Product = require("../models/Product");
const User = require("../models/User");
const Payment = require("../models/Payment");
const Notification = require("../models/Notification");


const { protect } = require("../middleware/authMiddleware");
const mayaService = require("../services/mayaService");


// HELPER
function createError(message, statusCode = 400) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function isValidAmount(received, expected) {
    const receivedCents = Math.round(Number(received) * 100);
    const expectedCents = Math.round(Number(expected) * 100);

    return (
        Number.isFinite(receivedCents) &&
        Number.isFinite(expectedCents) &&
        receivedCents === expectedCents
    );
}

// MAYA WEBHOOK PUBLIC KEYS - SANDBOX
const MAYA_SANDBOX_KEYS = [
    `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAjNkSX6p+goDPaPAYuTzT
zKTCBeLhh8FkPMbZxDKTUxF93dOwiC7jsdx7KyopupeLosiVlbs+gpAJ7XBQP/Ex
giyzXC9TljpyvkUQfyRPMAMKq+BzxdUliTl6hgrLBsH28CP5FuPHCsfxDXe7mDtv
9H4mP3SKO0HfkZ45tudxD9CWbwWKF0lU9LRbLlJ0y7KEaK7Rv9fI1Dp/KPT+9pls
tU+CPNKaxJjGRKGuxW2AOCabSD0cTZNXki+K51mNoma7Mj1HMhnsR68FGJvCqk1q
Wsr3q8+EUMVPBMX+5nKATfZYGvxg4ytzT8pnEVeWl6phYKviB9aVVwurh1gDJB4r
lQIDAQAB
-----END PUBLIC KEY-----`,

    `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAp14gezqq4dGWu7EZ7BHx
8wD3y1hqxwQR7UYPXtXJP+WngN4wqwatjsnQaRGnmdPRG8VEzUzw9PlR7t7P24uW
+J08xBrtTVouD2MKglcIcy13rt1XL79zr/LIAFMFI6f4O8/OQi1xsGsZ6xarD+wl
OQKG4W66I3yp2jNAbge25eSPuo0BNqPWvebMcIYJu4f3Fxu1eDgeM6zCEqLc6+jX
cNTP/zFHCvQaiIlLOqfgXDRPBcHPPZ2qcB99UVPAHXBKsKdtBB2w2qT2l99MlTAB
iRy+IKtVQcQyRP7T8blegO25x35G2CZ3VCKPkmUen3eXQ4+r5fVlzEIBSfNvBwT9
jQIDAQAB
-----END PUBLIC KEY-----`
];

// MAYA WEBHOOK SIGNATURE VERIFICATION
function flattenMayaPayload(value, prefix = "", result = []) {
    if (Array.isArray(value)) {
        value.forEach((item, index) => {
            flattenMayaPayload(item, `${prefix}.${index}`, result);
        });

        return result;
    }

    if (value && typeof value === "object") {
        Object.keys(value).forEach((key) => {
            const fullKey = prefix
                ? `${prefix}.${key}`
                : key;

            flattenMayaPayload(value[key], fullKey, result);
        });

        return result;
    }

    if (value !== null && value !== undefined) {
        result.push(`${prefix}=${String(value)}`);
    }

    return result;
}

function verifyMayaSignature(payload, signatureHeader) {
    if (!payload || !signatureHeader) {
        return false;
    }

    const parts = {};

    signatureHeader.split(",").forEach((part) => {
        const separator = part.indexOf("=");

        if (separator === -1) {
            return;
        }

        const key = part.slice(0, separator).trim();
        const value = part.slice(separator + 1).trim();

        parts[key] = value;
    });

    const nonce = parts.nonce;
    const signature = parts.v1;

    if (!nonce || !signature) {
        return false;
    }

    const flattenedPayload = flattenMayaPayload(payload)
        .sort()
        .join("&");

    const message = `${flattenedPayload}&nonce=${nonce}`;

    return MAYA_SANDBOX_KEYS.some((publicKey) => {
        try {
            const verifier = crypto.createVerify("RSA-SHA256");

            verifier.update(message);
            verifier.end();

            return verifier.verify(
                publicKey,
                signature,
                "hex"
            );
        } catch (error) {
            console.error(
                "MAYA SIGNATURE VERIFICATION ERROR:",
                error.message
            );

            return false;
        }
    });
}

// CUSTOMER: CREATE MAYA CHECKOUT
// POST /api/maya/checkout

// CUSTOMER: CREATE MAYA CHECKOUT
// POST /api/maya/checkout
router.post("/checkout", protect, async (req, res) => {
    let session;
    let newOrderId = null;
    let mayaRequestStarted = false;

    try {
        const user = await User.findById(req.user.id);

        if (!user || user.role !== "Customer") {
            throw createError(
                "Only customer accounts can place orders.",
                403
            );
        }

        const {
            items,
            shippingAddress,
            notes,
            couponCode
        } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            throw createError("Your cart is empty.");
        }

        if (items.length > 50) {
            throw createError("Too many items in one order.");
        }

        if (
            !shippingAddress ||
            !shippingAddress.fullName ||
            !shippingAddress.phone ||
            !shippingAddress.address ||
            !shippingAddress.city ||
            !shippingAddress.postalCode
        ) {
            throw createError(
                "Please complete your shipping information."
            );
        }

        const orderNumber =
            "STW-" +
            Date.now().toString().slice(-8) +
            Math.floor(100 + Math.random() * 900);

        session = await mongoose.startSession();

        await session.withTransaction(async () => {
            let subtotalAmount = 0;
            let discountAmount = 0;
            let totalAmount = 0;
            let appliedCoupon = null;

            const orderItems = [];

            // VALIDATE PRODUCTS AND DEDUCT STOCK
            for (const item of items) {
                const productId = item.product || item.productId;
                const variationId = item.variationId;

                if (
                    !mongoose.Types.ObjectId.isValid(productId) ||
                    !mongoose.Types.ObjectId.isValid(variationId)
                ) {
                    throw createError(
                        "Invalid product or product variation."
                    );
                }

                const quantity = Number(item.quantity);

                if (
                    !Number.isInteger(quantity) ||
                    quantity < 1 ||
                    quantity > 20
                ) {
                    throw createError(
                        "Each item quantity must be between 1 and 20."
                    );
                }

                const product = await Product.findOne({
                    _id: productId,
                    status: "Available"
                }).session(session);

                if (!product) {
                    throw createError(
                        "One or more products are unavailable."
                    );
                }

                const variation = product.variations.id(variationId);

                if (!variation) {
                    throw createError(
                        `${product.name} variation is unavailable.`
                    );
                }

                if (Number(variation.stock) < quantity) {
                    throw createError(
                        `Not enough stock for ${product.name}.`
                    );
                }

                const stockUpdate = await Product.updateOne(
                    {
                        _id: product._id,
                        status: "Available",
                        variations: {
                            $elemMatch: {
                                _id: variation._id,
                                stock: { $gte: quantity }
                            }
                        }
                    },
                    {
                        $inc: {
                            "variations.$.stock": -quantity
                        }
                    },
                    { session }
                );

                if (stockUpdate.modifiedCount !== 1) {
                    throw createError(
                        `Stock changed for ${product.name}. Please try again.`
                    );
                }

                const price = Number(product.price);
                const subtotal = price * quantity;

                if (
                    !Number.isFinite(subtotal) ||
                    subtotal <= 0
                ) {
                    throw createError("Invalid product price.");
                }

                subtotalAmount += subtotal;

                orderItems.push({
                    product: product._id,
                    variationId: variation._id,
                    productName: product.name,
                    size: variation.size,
                    color: variation.color,
                    quantity,
                    price,
                    subtotal
                });
            }

            subtotalAmount = Number(
                subtotalAmount.toFixed(2)
            );

            if (
                !Number.isFinite(subtotalAmount) ||
                subtotalAmount <= 0
            ) {
                throw createError("Invalid order total.");
            }

            // VALIDATE COUPON
            const normalizedCouponCode = String(
                couponCode || ""
            ).trim().toUpperCase();

            if (normalizedCouponCode) {
                const now = new Date();

                const coupon = await Coupon.findOne({
                    code: normalizedCouponCode,
                    isActive: true
                }).session(session);

                if (!coupon) {
                    throw createError(
                        "Invalid or inactive coupon."
                    );
                }

                if (coupon.startDate && now < coupon.startDate) {
                    throw createError(
                        "This coupon is not yet available."
                    );
                }

                if (coupon.expiryDate && now > coupon.expiryDate) {
                    throw createError(
                        "This coupon has expired."
                    );
                }

                if (
                    coupon.usageLimit !== null &&
                    coupon.usageCount >= coupon.usageLimit
                ) {
                    throw createError(
                        "Coupon usage limit reached."
                    );
                }

                if (
                    subtotalAmount < coupon.minimumOrderAmount
                ) {
                    throw createError(
                        `Minimum order amount is ₱${coupon.minimumOrderAmount}.`
                    );
                }

                if (coupon.discountType === "Percentage") {
                    discountAmount =
                        subtotalAmount *
                        (coupon.discountValue / 100);

                    if (coupon.maximumDiscount !== null) {
                        discountAmount = Math.min(
                            discountAmount,
                            coupon.maximumDiscount
                        );
                    }
                } else {
                    discountAmount = coupon.discountValue;
                }

                discountAmount = Number(
                    Math.min(
                        discountAmount,
                        subtotalAmount
                    ).toFixed(2)
                );

                appliedCoupon = coupon;
            }

            // CALCULATE FINAL AMOUNT
            totalAmount = Number(
                (subtotalAmount - discountAmount).toFixed(2)
            );

            // CREATE ORDER
            const createdOrders = await Order.create(
                [
                    {
                        orderNumber,
                        customer: user._id,
                        items: orderItems,

                        shippingAddress: {
                            fullName: String(
                                shippingAddress.fullName
                            ).trim(),

                            phone: String(
                                shippingAddress.phone
                            ).trim(),

                            address: String(
                                shippingAddress.address
                            ).trim(),

                            city: String(
                                shippingAddress.city
                            ).trim(),

                            postalCode: String(
                                shippingAddress.postalCode
                            ).trim()
                        },

                        paymentMethod: "Maya",
                        paymentStatus: "Pending",
                        orderStatus: "Pending",

                        subtotalAmount,
                        couponId: appliedCoupon
                            ? appliedCoupon._id
                            : null,

                        couponCode: appliedCoupon
                            ? appliedCoupon.code
                            : "",

                        discountAmount,
                        totalAmount,

                        stockDeducted: true,
                        stockRestored: false,
                        notes: String(notes || "").trim()
                    }
                ],
                { session }
            );

            const order = createdOrders[0];

            newOrderId = order._id;

            // RECORD COUPON USAGE
            if (appliedCoupon) {
                const usageFilter = {
                    _id: appliedCoupon._id,
                    isActive: true,
                    usageCount: {
                        $eq: appliedCoupon.usageCount
                    }
                };

                if (appliedCoupon.usageLimit !== null) {
                    usageFilter.usageCount.$lt =
                        appliedCoupon.usageLimit;
                }

                const couponUpdate = await Coupon.updateOne(
                    usageFilter,
                    {
                        $inc: {
                            usageCount: 1
                        },

                        $push: {
                            usages: {
                                customer: user._id,
                                order: order._id,
                                orderNumber: order.orderNumber,
                                discountAmount,
                                usedAt: new Date()
                            }
                        }
                    },
                    { session }
                );

                if (couponUpdate.modifiedCount !== 1) {
                    throw createError(
                        "This coupon has just reached its usage limit. Please try another coupon."
                    );
                }
            }

            // CREATE MAYA PAYMENT RECORD
            await Payment.create(
                [
                    {
                        order: order._id,
                        customer: user._id,
                        paymentMethod: "Maya",
                        amount: totalAmount,
                        status: "Pending",
                        provider: "Maya",
                        checkoutStatus: "Created",
                        notes: String(notes || "").trim()
                    }
                ],
                { session }
            );
        });

        const order = await Order.findById(newOrderId);

        if (!order) {
            throw new Error("Order could not be found.");
        }

        const payment = await Payment.findOne({
            order: order._id,
            customer: user._id,
            paymentMethod: "Maya"
        });

        if (!payment) {
            throw new Error("Payment record not found.");
        }

        // CREATE MAYA CHECKOUT SESSION
        mayaRequestStarted = true;

        const mayaCheckout = await mayaService.createCheckout(
            order,
            user
        );

        if (
            !mayaCheckout ||
            !mayaCheckout.checkoutId ||
            !mayaCheckout.redirectUrl ||
            !mayaCheckout.requestReferenceNumber
        ) {
            throw new Error(
                "Maya returned an incomplete checkout response."
            );
        }

        payment.checkoutId = mayaCheckout.checkoutId;
        payment.requestReferenceNumber =
            mayaCheckout.requestReferenceNumber;

        payment.checkoutUrl = mayaCheckout.redirectUrl;
        payment.checkoutStatus = "Pending";

        await payment.save();

        return res.status(201).json({
            success: true,
            message: "Maya checkout created successfully.",
            order,
            redirectUrl: mayaCheckout.redirectUrl
        });

    } catch (error) {
        console.error("MAYA CHECKOUT ERROR:", error);

        // RESTORE STOCK IF MAYA REQUEST HAS NOT STARTED
        if (newOrderId && !mayaRequestStarted) {
            let rollbackSession;

            try {
                rollbackSession = await mongoose.startSession();

                await rollbackSession.withTransaction(async () => {
                    const order = await Order.findById(
                        newOrderId
                    ).session(rollbackSession);

                    if (
                        order &&
                        order.stockDeducted &&
                        !order.stockRestored
                    ) {
                        for (const item of order.items) {
                            await Product.updateOne(
                                {
                                    _id: item.product,
                                    "variations._id": item.variationId
                                },
                                {
                                    $inc: {
                                        "variations.$.stock": item.quantity
                                    }
                                },
                                { session: rollbackSession }
                            );
                        }

                        order.stockRestored = true;
                        order.orderStatus = "Cancelled";
                        order.paymentStatus = "Failed";

                        await order.save({
                            session: rollbackSession
                        });
                    }

                    // RELEASE COUPON USAGE WHEN CHECKOUT
                    // COULD NOT BE STARTED
                    if (order && order.couponId) {
                        await Coupon.updateOne(
                            {
                                _id: order.couponId,
                                "usages.order": order._id
                            },
                            {
                                $inc: {
                                    usageCount: -1
                                },
                                $pull: {
                                    usages: {
                                        order: order._id
                                    }
                                }
                            },
                            { session: rollbackSession }
                        );
                    }

                    await Payment.updateOne(
                        { order: newOrderId },
                        {
                            $set: {
                                status: "Failed",
                                checkoutStatus: "Failed"
                            }
                        },
                        { session: rollbackSession }
                    );
                });

            } catch (rollbackError) {
                console.error(
                    "MAYA CHECKOUT ROLLBACK ERROR:",
                    rollbackError
                );
            } finally {
                if (rollbackSession) {
                    await rollbackSession.endSession();
                }
            }
        }

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to create Maya checkout. Please try again."
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
});




// CUSTOMER: CHECK AND VERIFY MAYA PAYMENT STATUS
// GET /api/v1/maya/order/:orderId/status

router.get(
    "/order/:orderId/status",
    protect,
    async (req, res) => {
        try {
            if (!mongoose.Types.ObjectId.isValid(req.params.orderId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid order ID."
                });
            }

            const user = await User.findById(req.user.id);

            if (!user || user.role !== "Customer") {
                return res.status(403).json({
                    success: false,
                    message: "Only customers can check payment status."
                });
            }

            const order = await Order.findOne({
                _id: req.params.orderId,
                customer: user._id,
                paymentMethod: "Maya"
            }).populate("items.product", "name images image");

            if (!order) {
                return res.status(404).json({
                    success: false,
                    message: "Maya order not found."
                });
            }

            const payment = await Payment.findOne({
                order: order._id,
                customer: user._id,
                paymentMethod: "Maya"
            });

            if (!payment) {
                return res.status(404).json({
                    success: false,
                    message: "Payment record not found."
                });
            }

            // VERIFY DIRECTLY WITH MAYA WHEN NOT YET PAID
            if (
                payment.status !== "Paid" &&
                payment.checkoutId
            ) {
                try {
                    const mayaResult = await mayaService.getCheckoutStatus(
                        payment.checkoutId
                    );

                    const mayaStatus = mayaResult.status;

                    console.log(
                        "MAYA PAYMENT STATUS:",
                        payment.checkoutId,
                        mayaStatus || "UNKNOWN"
                    );

                    if (mayaStatus === "PAYMENT_SUCCESS") {
                        payment.status = "Paid";
                        payment.checkoutStatus = "Paid";
                        payment.paymentDate = new Date();

                        order.paymentStatus = "Paid";

                        if (order.orderStatus === "Pending") {
                            order.orderStatus = "Confirmed";
                        }

                        await payment.save();
                        await order.save();

                        // CREATE NOTIFICATION ONLY IF NOT ALREADY PRESENT
                        const existingNotification =
                            await Notification.findOne({
                                recipient: order.customer,
                                order: order._id,
                                title: "Payment Successful"
                            });

                        if (!existingNotification) {
                            await Notification.create({
                                recipient: order.customer,
                                order: order._id,
                                orderNumber: order.orderNumber,
                                title: "Payment Successful",
                                message:
                                    `Your Maya payment for order ${order.orderNumber} has been confirmed.`,
                                orderStatus: order.orderStatus
                            });
                        }

                    } else if (
                        [
                            "PAYMENT_FAILED",
                            "PAYMENT_EXPIRED",
                            "PAYMENT_CANCELLED"
                        ].includes(mayaStatus)
                    ) {
                        // NEVER DOWNGRADE A PAID PAYMENT
                        if (payment.status !== "Paid") {
                            payment.status = "Failed";

                            payment.checkoutStatus =
                                mayaStatus === "PAYMENT_EXPIRED"
                                    ? "Expired"
                                    : mayaStatus === "PAYMENT_CANCELLED"
                                        ? "Cancelled"
                                        : "Failed";

                            order.paymentStatus = "Failed";

                            await payment.save();
                            await order.save();
                        }
                    }

                } catch (mayaError) {
                    // Keep the order pending if Maya cannot be reached.
                    // Never mark a payment as successful without verification.
                    console.error(
                        "MAYA DIRECT STATUS VERIFICATION ERROR:",
                        mayaError.message
                    );
                }
            }

            // RELOAD UPDATED ORDER AND PAYMENT
            const updatedOrder = await Order.findById(order._id)
                .populate("items.product", "name images image");

            const updatedPayment = await Payment.findOne({
                order: order._id,
                customer: user._id,
                paymentMethod: "Maya"
            });

            return res.status(200).json({
                success: true,

                order: {
                    _id: updatedOrder._id,
                    id: updatedOrder._id,
                    orderNumber: updatedOrder.orderNumber,
                    orderStatus: updatedOrder.orderStatus,
                    paymentStatus: updatedOrder.paymentStatus,
                    paymentMethod: updatedOrder.paymentMethod,
                    items: updatedOrder.items,
                    shippingAddress: updatedOrder.shippingAddress,
                    subtotalAmount: updatedOrder.subtotalAmount,
                    discountAmount: updatedOrder.discountAmount,
                    totalAmount: updatedOrder.totalAmount,
                    createdAt: updatedOrder.createdAt
                },

                payment: {
                    paymentMethod: updatedPayment.paymentMethod,
                    status: updatedPayment.status,
                    checkoutStatus: updatedPayment.checkoutStatus,
                    paymentDate: updatedPayment.paymentDate,
                    amount: updatedPayment.amount,
                    checkoutId: updatedPayment.checkoutId,
                    requestReferenceNumber:
                        updatedPayment.requestReferenceNumber,
                    providerTransactionId:
                        updatedPayment.providerTransactionId
                }
            });

        } catch (error) {
            console.error("MAYA PAYMENT STATUS ERROR:", error);

            return res.status(500).json({
                success: false,
                message: "Unable to retrieve payment status."
            });
        }
    }
);

// MAYA WEBHOOK
// POST /api/maya/webhook
router.post("/webhook", async (req, res) => {
    let session;

    try {
        const timestamp = Number(
            req.headers["x-maya-webhook-timestamp"]
        );

        const signatureHeader =
            req.headers["x-maya-webhook-signature"];

        // Validate timestamp: 5-minute tolerance
        if (
            !Number.isFinite(timestamp) ||
            Math.abs(Date.now() - timestamp) > 5 * 60 * 1000
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired webhook timestamp."
            });
        }

        // Verify Maya signature
        const validSignature = verifyMayaSignature(
            req.body,
            signatureHeader
        );

        if (!validSignature) {
            return res.status(401).json({
                success: false,
                message: "Invalid Maya webhook signature."
            });
        }

        const requestReferenceNumber =
            req.body.requestReferenceNumber;

        const paymentStatus =
            req.body.paymentStatus || req.body.status;

        const eventId = String(
            req.body.id ||
            `${requestReferenceNumber}-${paymentStatus}`
        );

        if (!requestReferenceNumber || !paymentStatus) {
            return res.status(400).json({
                success: false,
                message: "Missing Maya payment information."
            });
        }

        const allowedStatuses = [
            "PAYMENT_SUCCESS",
            "PAYMENT_FAILED",
            "PAYMENT_EXPIRED",
            "PAYMENT_CANCELLED"
        ];

        if (!allowedStatuses.includes(paymentStatus)) {
            return res.status(200).json({
                success: true,
                message: "Webhook event acknowledged."
            });
        }

        session = await mongoose.startSession();

        await session.withTransaction(async () => {
            const payment = await Payment.findOne({
                requestReferenceNumber,
                paymentMethod: "Maya"
            }).session(session);

            if (!payment) {
                throw createError(
                    "Maya payment record not found.",
                    404
                );
            }

            const order = await Order.findById(
                payment.order
            ).session(session);

            if (!order) {
                throw createError("Order not found.", 404);
            }

            // Prevent duplicate webhook events
            if (!Array.isArray(payment.processedWebhookEvents)) {
                payment.processedWebhookEvents = [];
            }

            if (
                payment.processedWebhookEvents.includes(eventId)
            ) {
                return;
            }

            // Verify amount and currency before accepting SUCCESS.
            // Maya checkout events can provide totalAmount.value.
            // Other Maya payment events can provide amount/currency.
            if (paymentStatus === "PAYMENT_SUCCESS") {
                const receivedAmount =
                    req.body.totalAmount?.value ??
                    req.body.amount;

                const receivedCurrency =
                    req.body.totalAmount?.currency ||
                    req.body.currency;

                if (
                    !isValidAmount(
                        receivedAmount,
                        payment.amount
                    ) ||
                    receivedCurrency !== "PHP"
                ) {
                    throw createError(
                        "Maya payment amount or currency does not match.",
                        400
                    );
                }
            }

            payment.processedWebhookEvents.push(eventId);

            if (paymentStatus === "PAYMENT_SUCCESS") {
                // Do not create another notification if already paid.
                if (payment.status !== "Paid") {
                    payment.status = "Paid";
                    payment.checkoutStatus = "Paid";
                    payment.paymentDate = new Date();

                    payment.providerTransactionId =
                        req.body.id || "";

                    order.paymentStatus = "Paid";

                    if (order.orderStatus === "Pending") {
                        order.orderStatus = "Confirmed";
                    }

                    await Notification.create(
                        [
                            {
                                recipient: order.customer,
                                order: order._id,
                                orderNumber: order.orderNumber,
                                title: "Payment Successful",
                                message:
                                    `Your Maya payment for order ${order.orderNumber} has been confirmed.`,
                                orderStatus: order.orderStatus
                            }
                        ],
                        { session }
                    );
                }

            } else {
                // Never downgrade a successfully paid order.
                if (payment.status !== "Paid") {
                    payment.status = "Failed";

                    payment.checkoutStatus =
                        paymentStatus === "PAYMENT_EXPIRED"
                            ? "Expired"
                            : paymentStatus === "PAYMENT_CANCELLED"
                                ? "Cancelled"
                                : "Failed";

                    order.paymentStatus = "Failed";
                }
            }

            await payment.save({ session });
            await order.save({ session });
        });

        return res.status(200).json({
            success: true,
            message: "Maya webhook processed successfully."
        });

    } catch (error) {
        console.error("MAYA WEBHOOK ERROR:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to process Maya webhook."
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
});

module.exports = router;
