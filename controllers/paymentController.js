const paymentService = require("../services/paymentService");
const Order = require("../models/Order");

// Get all payments
exports.getAllPayments = async (req, res) => {
    try {
        const payments = await paymentService.getAllPayments();

        return res.status(200).json({
            success: true,
            payments
        });
    } catch (error) {
        console.error("GET PAYMENTS ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve payments."
        });
    }
};

// Get payment by order ID
exports.getPaymentByOrder = async (req, res) => {
    try {
        const payment = await paymentService.getPaymentByOrder(
            req.params.orderId
        );

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "Payment record not found."
            });
        }

        return res.status(200).json({
            success: true,
            payment
        });
    } catch (error) {
        console.error("GET PAYMENT ERROR:", error);

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

// Update payment status and synchronize order
exports.updatePaymentStatus = async (req, res) => {
    try {
        const { status, transactionReference } = req.body;

        const payment = await paymentService.updatePaymentStatus(
            req.params.id,
            status,
            transactionReference
        );

        await Order.findByIdAndUpdate(
            payment.order,
            { paymentStatus: status },
            { runValidators: true }
        );

        return res.status(200).json({
            success: true,
            message: "Payment and order status updated successfully.",
            payment
        });
    } catch (error) {
        console.error("UPDATE PAYMENT ERROR:", error);

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

// Delete payment
exports.deletePayment = async (req, res) => {
    try {
        await paymentService.deletePayment(req.params.id);

        return res.status(200).json({
            success: true,
            message: "Payment deleted successfully."
        });
    } catch (error) {
        console.error("DELETE PAYMENT ERROR:", error);

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
};
