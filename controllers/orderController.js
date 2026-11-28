
const orderService = require("../services/orderService");

// PLACE ORDER
exports.createOrder = async (req, res) => {
    try {
        const order = await orderService.createOrder(
            req.user.id,
            req.body
        );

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
    }
};

// GET ALL ORDERS
exports.getAllOrders = async (req, res) => {
    try {
        const orders = await orderService.getAllOrders();

        return res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error("GET ALL ORDERS ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve orders."
        });
    }
};

// GET CUSTOMER ORDERS
exports.getCustomerOrders = async (req, res) => {
    try {
        const orders = await orderService.getCustomerOrders(
            req.user.id
        );

        return res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error("GET CUSTOMER ORDERS ERROR:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to retrieve your orders."
        });
    }
};

// GET ONE ORDER
exports.getOrderById = async (req, res) => {
    try {
        const order = await orderService.getOrderById(
            req.params.id
        );

        if (
            req.user.role !== "Admin" &&
            String(order.customer._id || order.customer) !==
                String(req.user.id)
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to view this order."
            });
        }

        return res.status(200).json({
            success: true,
            order
        });

    } catch (error) {
        console.error("GET ORDER ERROR:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Unable to retrieve order."
        });
    }
};

// UPDATE PAYMENT STATUS
exports.updatePaymentStatus = async (req, res) => {
    try {
        const { status, transactionReference } = req.body;

        const result = await orderService.updatePaymentStatus(
            req.params.id,
            status,
            transactionReference
        );

        return res.status(200).json({
            success: true,
            message: "Payment status updated successfully!",
            order: result.order,
            payment: result.payment
        });

    } catch (error) {
        console.error("UPDATE PAYMENT STATUS ERROR:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Unable to update payment status."
        });
    }
};

// UPDATE ORDER STATUS
exports.updateOrderStatus = async (req, res) => {
    try {
        const order = await orderService.updateOrderStatus(
            req.params.id,
            req.body.orderStatus
        );

        return res.status(200).json({
            success: true,
            message: "Order status updated successfully!",
            order
        });

    } catch (error) {
        console.error("UPDATE ORDER STATUS ERROR:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Unable to update order status."
        });
    }
};

// DELETE ORDER
exports.deleteOrder = async (req, res) => {
    try {
        const result = await orderService.deleteOrder(
            req.params.id,
            req.user.id,
            req.user.role
        );

        return res.status(200).json({
            success: true,
            message: result.message
        });

    } catch (error) {
        console.error("DELETE ORDER ERROR:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Unable to delete order."
        });
    }
};
