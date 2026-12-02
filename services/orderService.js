
const mongoose = require("mongoose");

const Order = require("../models/Order");
const Product = require("../models/Product");
const User = require("../models/User");
const Payment = require("../models/Payment");
const Notification = require("../models/Notification");
const Coupon = require("../models/Coupon");

const allowedOrderStatuses = [
    "Pending",
    "Confirmed",
    "Processing",
    "Shipped",
    "Delivered",
    "Cancelled"
];

const allowedPaymentStatuses = [
    "Pending",
    "Paid",
    "Failed",
    "Refunded"
];

function createError(message, statusCode = 400) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function validateId(id, label = "ID") {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw createError(`Invalid ${label}.`);
    }
}

// PLACE ORDER
exports.createOrder = async (customerId, orderData) => {
    validateId(customerId, "customer ID");

    const session = await mongoose.startSession();

    try {
        let createdOrderId;

        await session.withTransaction(async () => {
            const user = await User.findById(customerId).session(session);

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
            } = orderData;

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

            const allowedPayments = [
                "Cash on Delivery",
                "GCash",
                "Bank Transfer",
                "Maya"
            ];

            if (!allowedPayments.includes(paymentMethod)) {
                throw createError("Invalid payment method.");
            }

            const orderNumber =
                "STW-" +
                Date.now().toString().slice(-8) +
                Math.floor(100 + Math.random() * 900);

            let subtotalAmount = 0;
            let discountAmount = 0;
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

                const price = Number(product.price);
                const subtotal = price * quantity;

                if (!Number.isFinite(price) || price < 0) {
                    throw createError(
                        `Invalid price for ${product.name}.`
                    );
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

            // VALIDATE AND CALCULATE COUPON
            const normalizedCouponCode = String(
                couponCode || ""
            ).trim().toUpperCase();

            if (normalizedCouponCode) {
                const coupon = await Coupon.findOne({
                    code: normalizedCouponCode,
                    isActive: true
                }).session(session);

                if (!coupon) {
                    throw createError("Invalid or inactive coupon.");
                }

                const now = new Date();

                if (coupon.startDate && now < coupon.startDate) {
                    throw createError(
                        "This coupon is not yet available."
                    );
                }

                if (coupon.expiryDate && now > coupon.expiryDate) {
                    throw createError("This coupon has expired.");
                }

                if (
                    coupon.usageLimit !== null &&
                    coupon.usageCount >= coupon.usageLimit
                ) {
                    throw createError("Coupon usage limit reached.");
                }

                if (
                    subtotalAmount <
                    Number(coupon.minimumOrderAmount || 0)
                ) {
                    throw createError(
                        `Minimum order amount is ₱${coupon.minimumOrderAmount}.`
                    );
                }

                const discountValue = Number(coupon.discountValue);

                if (
                    !Number.isFinite(discountValue) ||
                    discountValue <= 0
                ) {
                    throw createError(
                        "This coupon does not provide a valid discount."
                    );
                }

                if (coupon.discountType === "Percentage") {
                    discountAmount =
                        subtotalAmount * (discountValue / 100);

                    if (coupon.maximumDiscount !== null) {
                        discountAmount = Math.min(
                            discountAmount,
                            Number(coupon.maximumDiscount)
                        );
                    }
                } else if (coupon.discountType === "Fixed") {
                    discountAmount = discountValue;
                } else {
                    throw createError("Invalid coupon discount type.");
                }

                discountAmount = Math.min(
                    discountAmount,
                    subtotalAmount
                );

                discountAmount = Number(discountAmount.toFixed(2));

                if (
                    !Number.isFinite(discountAmount) ||
                    discountAmount <= 0
                ) {
                    throw createError(
                        "This coupon does not provide a valid discount."
                    );
                }

                appliedCoupon = coupon;
            }

            const totalAmount = Number(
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
            if (appliedCoupon) {
                const couponUpdateQuery = {
                    _id: appliedCoupon._id,
                    isActive: true
                };

                if (appliedCoupon.usageLimit !== null) {
                    couponUpdateQuery.usageCount = {
                        $lt: appliedCoupon.usageLimit
                    };
                }

                const couponUpdate = await Coupon.updateOne(
                    couponUpdateQuery,
                    {
                        $inc: {
                            usageCount: 1
                        },
                        $push: {
                            usages: {
                                customer: user._id,
                                order: newOrder._id,
                                orderNumber,
                                discountAmount,
                                usedAt: new Date()
                            }
                        }
                    },
                    { session }
                );

                if (couponUpdate.modifiedCount !== 1) {
                    throw createError(
                        "Coupon usage limit reached. Please try another coupon."
                    );
                }
            }

            // CREATE PAYMENT RECORD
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

            createdOrderId = newOrder._id;
        });

        return await Order.findById(createdOrderId)
            .populate("customer", "name email")
            .populate("items.product", "name images price");

    } finally {
        await session.endSession();
    }
};

// GET ALL ORDERS
exports.getAllOrders = async () => {
    return await Order.find()
        .populate("customer", "name email")
        .populate("items.product", "name images price")
        .sort({ createdAt: -1 });
};

// GET CUSTOMER ORDERS
exports.getCustomerOrders = async (customerId) => {
    validateId(customerId, "customer ID");

    const user = await User.findById(customerId);

    if (!user || user.role !== "Customer") {
        throw createError("Customer access required.", 403);
    }

    return await Order.find({ customer: customerId })
        .populate("items.product", "name images")
        .sort({ createdAt: -1 });
};

// GET ONE ORDER
exports.getOrderById = async (orderId) => {
    validateId(orderId, "order ID");

    const order = await Order.findById(orderId)
        .populate("customer", "name email")
        .populate("items.product", "name images price");

    if (!order) {
        throw createError("Order not found.", 404);
    }

    return order;
};

// UPDATE PAYMENT STATUS
exports.updatePaymentStatus = async (
    orderId,
    status,
    transactionReference
) => {
    validateId(orderId, "order ID");

    if (!allowedPaymentStatuses.includes(status)) {
        throw createError("Invalid payment status.");
    }

    const session = await mongoose.startSession();

    try {
        let updatedOrder;
        let updatedPayment;

        await session.withTransaction(async () => {
            const order = await Order.findById(orderId).session(session);

            if (!order) {
                throw createError("Order not found.", 404);
            }

            if (
                order.orderStatus === "Cancelled" &&
                status === "Paid"
            ) {
                throw createError(
                    "A cancelled order cannot be marked as paid."
                );
            }

            order.paymentStatus = status;
            await order.save({ session });

            let payment = await Payment.findOne({
                order: order._id
            }).session(session);

            if (!payment) {
                const createdPayments = await Payment.create(
                    [
                        {
                            order: order._id,
                            customer: order.customer,
                            paymentMethod: order.paymentMethod,
                            amount: order.totalAmount,
                            status,
                            transactionReference:
                                transactionReference !== undefined
                                    ? String(transactionReference).trim()
                                    : "",
                            paymentDate:
                                status === "Paid" ? new Date() : null
                        }
                    ],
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

        return {
            order: updatedOrder,
            payment: updatedPayment
        };

    } finally {
        await session.endSession();
    }
};

// UPDATE ORDER STATUS AND RESTORE STOCK
exports.updateOrderStatus = async (orderId, newStatus) => {
    validateId(orderId, "order ID");

    if (!allowedOrderStatuses.includes(newStatus)) {
        throw createError("Invalid order status.");
    }

    const session = await mongoose.startSession();

    try {
        let updatedOrder;

        await session.withTransaction(async () => {
            const order = await Order.findById(orderId).session(session);

            if (!order) {
                throw createError("Order not found.", 404);
            }

            const previousStatus = order.orderStatus;

            if (previousStatus === "Cancelled") {
                if (newStatus !== "Cancelled") {
                    throw createError(
                        "A cancelled order cannot be reopened."
                    );
                }

                updatedOrder = order;
                return;
            }

            if (newStatus === "Cancelled") {
                if (
                    previousStatus === "Shipped" ||
                    previousStatus === "Delivered"
                ) {
                    throw createError(
                        "Shipped or delivered orders cannot be cancelled."
                    );
                }

                if (order.paymentStatus === "Paid") {
                    throw createError(
                        "This order has been paid. Refund the payment before cancelling it."
                    );
                }

                // RESTORE STOCK ONLY ONCE
                if (order.stockDeducted && !order.stockRestored) {
                    for (const item of order.items) {
                        if (!item.variationId) {
                            throw createError(
                                `Cannot restore stock for ${item.productName}: variation information is missing.`
                            );
                        }

                        const restoration = await Product.updateOne(
                            {
                                _id: item.product,
                                "variations._id": item.variationId
                            },
                            {
                                $inc: {
                                    "variations.$.stock": item.quantity
                                }
                            },
                            { session }
                        );

                        if (restoration.modifiedCount !== 1) {
                            throw createError(
                                `Unable to restore stock for ${item.productName}.`
                            );
                        }
                    }

                    order.stockRestored = true;
                }
            }

            order.orderStatus = newStatus;
            await order.save({ session });

            // CREATE CUSTOMER NOTIFICATION
            if (previousStatus !== newStatus) {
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

                const notification = notificationMessages[newStatus];

                await Notification.create(
                    [
                        {
                            recipient: order.customer,
                            order: order._id,
                            orderNumber: order.orderNumber,
                            title: notification.title,
                            message: notification.message,
                            orderStatus: newStatus,
                            isRead: false
                        }
                    ],
                    { session }
                );
            }

            updatedOrder = order;
        });

        return updatedOrder;

    } finally {
        await session.endSession();
    }
};

// DELETE CANCELLED ORDER
exports.deleteOrder = async (orderId, userId, userRole) => {
    validateId(orderId, "order ID");
    validateId(userId, "user ID");

    if (!["Admin", "Customer"].includes(userRole)) {
        throw createError(
            "You are not authorized to delete orders.",
            403
        );
    }

    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            const query = { _id: orderId };

            if (userRole === "Customer") {
                query.customer = userId;
            }

            const order = await Order.findOne(query).session(session);

            if (!order) {
                throw createError("Order not found.", 404);
            }

            if (order.orderStatus !== "Cancelled") {
                throw createError(
                    "Please cancel the order before deleting it."
                );
            }

            if (
                order.paymentStatus === "Paid" ||
                order.paymentStatus === "Refunded"
            ) {
                throw createError(
                    "This order has payment history and cannot be permanently deleted."
                );
            }

            const payments = await Payment.find({
                order: order._id
            }).session(session);

            for (const payment of payments) {
                if (
                    payment.status === "Paid" ||
                    payment.status === "Refunded"
                ) {
                    throw createError(
                        "This order has payment history and cannot be permanently deleted."
                    );
                }

                if (
                    payment.checkoutStatus === "Created" ||
                    payment.checkoutStatus === "Pending"
                ) {
                    throw createError(
                        "This order has an active Maya checkout. Please resolve or cancel the checkout before deleting the order."
                    );
                }
            }

            // DELETE RELATED NOTIFICATIONS
            await Notification.deleteMany(
                { order: order._id },
                { session }
            );

            // DELETE RELATED UNPAID PAYMENT RECORDS
            await Payment.deleteMany(
                { order: order._id },
                { session }
            );

            // DELETE THE SELECTED ORDER
            await Order.deleteOne(
                { _id: order._id },
                { session }
            );
        });

        return {
            success: true,
            message: "Cancelled order deleted successfully."
        };

    } finally {
        await session.endSession();
    }
};
