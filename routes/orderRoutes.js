
const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

const Order = require("../models/Order");
const Product = require("../models/Product");
const User = require("../models/User");
const Payment = require("../models/Payment");
const Notification = require("../models/Notification");
const Coupon = require("../models/Coupon");

const {
    protect,
    adminOnly
} = require("../middleware/authMiddleware");

// CUSTOM ERROR
function createError(message, statusCode = 400) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

// CUSTOMER: PLACE ORDER
// POST /api/orders


// CUSTOMER: PLACE ORDER
// POST /api/orders

router.post("/", protect, async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const user = await User.findById(req.user.id);

        if (!user) {
            throw createError("Customer account not found.", 401);
        }

        if (user.role !== "Customer") {
            throw createError(
                "Only customer accounts can place orders.",
                403
            );
        }

        const {
            items,
            shippingAddress,
            paymentMethod,
            notes,
            couponCode
        } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            throw createError("Your cart is empty.");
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

        const allowedPayments = [
            "Cash on Delivery",
            "GCash",
            "Bank Transfer"
        ];

        if (!allowedPayments.includes(paymentMethod)) {
            throw createError("Invalid payment method.");
        }

        if (items.length > 50) {
            throw createError("Too many items in one order.");
        }

        const orderNumber =
            "STW-" +
            Date.now().toString().slice(-8) +
            Math.floor(100 + Math.random() * 900);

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
                        `${product.name} variation is no longer available.`
                    );
                }

                if (Number(variation.stock) < quantity) {
                    throw createError(
                        `Not enough stock for ${product.name} (${variation.size}, ${variation.color}). Only ${variation.stock} available.`
                    );
                }

                // ATOMIC STOCK DEDUCTION
                const stockUpdate = await Product.updateOne(
                    {
                        _id: product._id,
                        status: "Available",
                        variations: {
                            $elemMatch: {
                                _id: variation._id,
                                size: variation.size,
                                color: variation.color,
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
                        `Stock changed while ordering ${product.name}. Please try again.`
                    );
                }

                // USE DATABASE PRODUCT PRICE
                const price = Number(product.price);
                const itemSubtotal = price * quantity;

                subtotalAmount += itemSubtotal;

                orderItems.push({
                    product: product._id,
                    variationId: variation._id,
                    productName: product.name,
                    size: variation.size,
                    color: variation.color,
                    quantity,
                    price,
                    subtotal: itemSubtotal
                });
            }

            subtotalAmount = Number(subtotalAmount.toFixed(2));

            // VALIDATE COUPON USING DATABASE SUBTOTAL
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

                if (subtotalAmount < coupon.minimumOrderAmount) {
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

            // CALCULATE FINAL ORDER TOTAL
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

                        paymentMethod,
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

            const newOrder = createdOrders[0];

            // RECORD COUPON USAGE
            // This happens only when an order is created.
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
                                order: newOrder._id,
                                orderNumber: newOrder.orderNumber,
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

            // AUTOMATICALLY CREATE PAYMENT RECORD
            await Payment.create(
                [
                    {
                        order: newOrder._id,
                        customer: user._id,
                        paymentMethod,
                        amount: totalAmount,
                        status: "Pending",
                        notes: String(notes || "").trim()
                    }
                ],
                { session }
            );
        });

        const order = await Order.findOne({ orderNumber });

        return res.status(201).json({
            success: true,
            message: "Your order has been placed successfully!",
            order
        });

    } catch (error) {
        console.error("PLACE ORDER ERROR:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to place your order."
        });

    } finally {
        await session.endSession();
    }
});


// ADMIN: UPDATE PAYMENT STATUS
// PUT /api/orders/:id/payment-status

router.put("/:id/payment-status", protect, adminOnly, async (req, res) => {
    const session = await mongoose.startSession();

    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            throw createError("Invalid order ID.", 400);
        }

        const allowedStatuses = [
            "Pending",
            "Paid",
            "Failed",
            "Refunded"
        ];

        const { status, transactionReference } = req.body;

        if (!allowedStatuses.includes(status)) {
            throw createError("Invalid payment status.", 400);
        }

        let updatedOrder;
        let updatedPayment;

        await session.withTransaction(async () => {
            const order = await Order.findById(
                req.params.id
            ).session(session);

            if (!order) {
                throw createError("Order not found.", 404);
            }

            // UPDATE ORDER PAYMENT STATUS
            order.paymentStatus = status;
            await order.save({ session });

            // FIND EXISTING PAYMENT RECORD
            let payment = await Payment.findOne({
                order: order._id
            }).session(session);

            // CREATE PAYMENT RECORD IF IT DOES NOT EXIST
            if (!payment) {
                const createdPayments = await Payment.create(
                    [{
                        order: order._id,
                        customer: order.customer,
                        paymentMethod: order.paymentMethod,
                        amount: order.totalAmount,
                        status,
                        transactionReference:
                            transactionReference || "",
                        paymentDate:
                            status === "Paid" ? new Date() : null
                    }],
                    { session }
                );

                payment = createdPayments[0];

            } else {
                payment.status = status;

                if (transactionReference !== undefined) {
                    payment.transactionReference =
                        String(transactionReference).trim();
                }

                if (status === "Paid" && !payment.paymentDate) {
                    payment.paymentDate = new Date();
                }

                await payment.save({ session });
            }

            updatedOrder = order;
            updatedPayment = payment;
        });

        return res.status(200).json({
            success: true,
            message: "Payment status updated successfully!",
            order: updatedOrder,
            payment: updatedPayment
        });

    } catch (error) {
        console.error("UPDATE PAYMENT STATUS ERROR:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to update payment status."
        });

    } finally {
        await session.endSession();
    }
});

// ADMIN: GET ALL ORDERS
// GET /api/orders

router.get("/", protect, adminOnly, async (req, res) => {
    try {
        console.log("ADMIN ORDERS: Request received");
        console.log("ADMIN USER:", req.user);

        const orders = await Order.find()
            .populate("customer", "name email")
            .populate("items.product", "name images price")
            .sort({ createdAt: -1 });

        console.log(
            "ADMIN ORDERS: Retrieved",
            orders.length,
            "orders"
        );

        return res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error("========== GET ORDERS ERROR ==========");
        console.error("Error name:", error.name);
        console.error("Error message:", error.message);
        console.error("Full error:", error.stack);
        console.error("======================================");

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve orders."
        });
    }
});

// CUSTOMER: GET MY ORDERS
// GET /api/orders/my-orders

router.get("/my-orders", protect, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);

        if (!user || user.role !== "Customer") {
            return res.status(403).json({
                success: false,
                message: "Customer access required."
            });
        }

        const orders = await Order.find({
            customer: user._id
        })
            .populate("items.product", "name images")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error("GET MY ORDERS ERROR:", error);

        res.status(500).json({
            success: false,
            message: "Unable to retrieve your orders."
        });
    }
});

// ADMIN AND CUSTOMER: DELETE ORDER
// DELETE /api/orders/:id


router.delete("/:id", protect, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID."
            });
        }

        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User account not found."
            });
        }

        let order;

        // CUSTOMER: Can delete only their own cancelled orders
        if (user.role === "Customer") {
            order = await Order.findOne({
                _id: req.params.id,
                customer: user._id
            });

            if (!order) {
                return res.status(404).json({
                    success: false,
                    message: "Order not found."
                });
            }

            if (order.orderStatus !== "Cancelled") {
                return res.status(400).json({
                    success: false,
                    message: "You can only delete cancelled orders."
                });
            }
        }

        // ADMIN: Can delete orders regardless of status
        else if (user.role === "Admin") {
            order = await Order.findById(req.params.id);

            if (!order) {
                return res.status(404).json({
                    success: false,
                    message: "Order not found."
                });
            }
        }

        // OTHER ROLES
        else {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to delete orders."
            });
        }

        await Order.findByIdAndDelete(order._id);

        return res.status(200).json({
            success: true,
            message: "Order deleted successfully."
        });

    } catch (error) {
        console.error("DELETE ORDER ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete order."
        });
    }
});


// ADMIN: UPDATE ORDER STATUS
// PUT /api/orders/:id/status

router.put("/:id/status", protect, adminOnly, async (req, res) => {
    const session = await mongoose.startSession();

    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            throw createError("Invalid order ID.", 400);
        }

        const allowedStatuses = [
            "Pending",
            "Confirmed",
            "Processing",
            "Shipped",
            "Delivered",
            "Cancelled"
        ];

        const { orderStatus } = req.body;

        if (!allowedStatuses.includes(orderStatus)) {
            throw createError("Invalid order status.");
        }

        let updatedOrder;

        await session.withTransaction(async () => {
            const order = await Order.findById(
                req.params.id
            ).session(session);

            if (!order) {
                throw createError("Order not found.", 404);
            }

            const previousStatus = order.orderStatus;

            if (previousStatus === "Cancelled") {
                if (orderStatus !== "Cancelled") {
                    throw createError(
                        "A cancelled order cannot be reopened."
                    );
                }

                updatedOrder = order;
                return;
            }

            if (orderStatus === "Cancelled") {
                if (
                    previousStatus === "Shipped" ||
                    previousStatus === "Delivered"
                ) {
                    throw createError(
                        "Shipped or delivered orders cannot be cancelled."
                    );
                }

                // RESTORE STOCK
                if (order.stockDeducted && !order.stockRestored) {
                    for (const item of order.items) {
                        if (!item.product) {
                            throw createError(
                                `Cannot restore stock for ${item.productName}: product information is missing.`
                            );
                        }

                        const product = await Product.findById(
                            item.product
                        ).session(session);

                        if (!product) {
                            throw createError(
                                `Cannot restore stock for ${item.productName}: the original product no longer exists.`
                            );
                        }

                        // FIND ORIGINAL VARIATION BY ID FIRST
                        let variation = item.variationId
                            ? product.variations.id(item.variationId)
                            : null;

                        // FALLBACK: MATCH SAVED SIZE AND COLOR
                        if (!variation) {
                            const matchingVariations =
                                product.variations.filter(v =>
                                    String(v.size).trim().toLowerCase() ===
                                        String(item.size || "").trim().toLowerCase() &&
                                    String(v.color).trim().toLowerCase() ===
                                        String(item.color || "").trim().toLowerCase()
                                );

                            if (matchingVariations.length === 1) {
                                variation = matchingVariations[0];
                            } else if (matchingVariations.length > 1) {
                                throw createError(
                                    `Multiple matching variations found for ${item.productName} (${item.size}, ${item.color}). Stock was not restored.`
                                );
                            }
                        }

                        if (!variation) {
                            console.error("STOCK RESTORATION DETAILS:", {
                                productId: String(item.product),
                                variationId: String(item.variationId),
                                productName: item.productName,
                                size: item.size,
                                color: item.color
                            });

                            throw createError(
                                `Unable to find the matching size and color variation for ${item.productName} (${item.size}, ${item.color}).`
                            );
                        }

                        const quantity = Number(item.quantity);

                        if (
                            !Number.isInteger(quantity) ||
                            quantity < 1
                        ) {
                            throw createError(
                                `Invalid quantity for ${item.productName}. Stock was not restored.`
                            );
                        }

                        // RESTORE THE CORRECT VARIATION STOCK
                        variation.stock =
                            Number(variation.stock) + quantity;

                        await product.save({ session });

                        console.log("STOCK RESTORED:", {
                            productName: product.name,
                            size: variation.size,
                            color: variation.color,
                            quantity,
                            newStock: variation.stock
                        });
                    }

                    order.stockRestored = true;
                }
            }

            // UPDATE ORDER STATUS
            order.orderStatus = orderStatus;

            await order.save({ session });

            // AUTOMATIC CUSTOMER NOTIFICATION
            if (previousStatus !== orderStatus) {
                const notificationMessages = {
                    Pending: {
                        title: "Order Status Updated",
                        message: "Your order status has been changed to Pending."
                    },

                    Confirmed: {
                        title: "Order Confirmed",
                        message: "Your order has been confirmed and is being prepared."
                    },

                    Processing: {
                        title: "Order Processing",
                        message: "Your order is now being processed."
                    },

                    Shipped: {
                        title: "Order Shipped",
                        message: "Good news! Your order has been shipped."
                    },

                    Delivered: {
                        title: "Order Delivered",
                        message: "Your order has been delivered. Thank you for shopping with STWELVE COLLECTION!"
                    },

                    Cancelled: {
                        title: "Order Cancelled",
                        message: "Your order has been cancelled."
                    }
                };

                const notification = notificationMessages[orderStatus];

                await Notification.create(
                    [
                        {
                            recipient: order.customer,
                            order: order._id,
                            orderNumber: order.orderNumber,
                            title: notification.title,
                            message: notification.message,
                            orderStatus,
                            isRead: false
                        }
                    ],
                    { session }
                );
            }

            updatedOrder = order;
        });

        return res.status(200).json({
            success: true,
            message: "Order status updated successfully!",
            order: updatedOrder
        });

    } catch (error) {
        console.error("UPDATE ORDER STATUS ERROR:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to update order status."
        });

    } finally {
        await session.endSession();
    }
});

module.exports = router;
